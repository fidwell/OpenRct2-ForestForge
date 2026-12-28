import { MapUtilities } from "../helpers/mapUtilities";
import { clamp } from "../helpers/mathUtilities";
import { groundHeight } from "../helpers/slopeUtilities";
import { tileRoll } from "../helpers/tileRoll";
import Palette from "../palettes/Palette";
import * as logger from "../services/logger";
import { FillSettings } from "./fillSettings";
import { heightMultiplier, isFullTile, pickWeighted, PlacementErrors, PlacementOption, placeObject, rankQuadrants, resolveOptions, usableOptions } from "./placement";
import { withPlacementCheats } from "./placementCheats";

// How far to look for nearby forest, in tiles. Trees near the edge of a forest are rarer within this distance.
const viewDistance = 3;
const recentHistoryLength = 8;
const minTreeChance = 0.08;
const maxTreeChance = 0.63;

// Every decision about how much to place uses a fixed roll per tile (see tileRoll)
const enum Roll { HasForest, HasTree, QuadrantCount }

interface ForestTile {
  readonly location: CoordsXY;
  readonly baseHeight: number;
  readonly slope: number;
  /** Whether forest could grow here: dry land with nothing but small scenery on it. */
  readonly isOpen: boolean;
  /** Whether all scenery here is from the palette, so that more can be added. */
  readonly isOurs: boolean;
  hasTree: boolean; // Any full-tile object
  readonly usedQuadrants: Set<number>;
  readonly objects: number[];
  isForest: boolean;
}

interface Planned {
  readonly tile: ForestTile;
  readonly option: PlacementOption;
  readonly quadrant: number | undefined;
}

// The game can put changes in a queue. Until they are made, the map doesn't show them yet, and the
// next part of the stroke would repeat them. Every machine keeps track of the same changes.
const pendingObjects = new Map<string, { object: number, quadrant: number | undefined }[]>();
const pendingRemovals = new Set<string>();

/** Call this once the game has made all changes of a `growForest` or `clearForest` call. */
export function finishPendingChanges(): void {
  pendingObjects.clear();
  pendingRemovals.clear();
}

/**
 * Adds scenery to the tiles where the forest is thinner than it should be, based on the scenery
 * nearby. It leaves existing scenery alone. Only call this while executing a game action.
 *
 * Tiles can be sculpted any number of times, so this must settle: once a tile is as full as its
 * surroundings call for, nothing more is added.
 *
 * As in `fillSelectionWithScenery`, nothing that differs between machines may affect the random numbers.
 * @returns Whether anything was placed.
 */
export function growForest(locations: CoordsXY[], settings: FillSettings): boolean {
  const allScenery = objectManager.getAllObjects("small_scenery");
  const resolved = resolveOptions(settings.palette, allScenery);
  const fullTile = usableOptions(resolved.fullTile);
  const quarterTile = usableOptions(resolved.quarterTile);
  if (fullTile.length === 0 && quarterTile.length === 0)
    return false;

  // Plan everything before placing anything, since tile elements can't be read safely after that
  const forest = new ForestReader([...resolved.fullTile, ...resolved.quarterTile], allScenery);
  const targetShare = settings.density / 10;
  const tiles = locations.map(l => forest.tileAt(l.x, l.y)).filter(t => t !== undefined && t.isOpen) as ForestTile[];

  for (const tile of tiles) {
    if (!tile.isForest
      && tileRoll(tile.location, Roll.HasForest) < targetShare
      && forest.lookAround(tile).openShare < targetShare) {
      tile.isForest = true;
    }
  }

  const planned: Planned[] = [];
  const recentObjects: number[] = [];
  const heights = fullTile.map(o => o.effectiveHeight);
  const minHeight = Math.min(...heights);
  const heightSpread = Math.max(1, Math.max(...heights) - minHeight);
  const heightSigma = Math.max(1.5, heightSpread * 0.4);

  const add = (tile: ForestTile, options: PlacementOption[], quadrant: number | undefined, multiplier: (option: PlacementOption) => number): void => {
    const nearby = forest.neighbors(tile).concat(tile);
    const option = pickWeighted(options, options.map(o => {
      const isNearby = nearby.some(t => t.objects.includes(o.object.index));
      const isRecent = recentObjects.includes(o.object.index);
      return o.weight * multiplier(o) * (isNearby ? 0.25 : 1) * (isRecent ? 0.35 : 1);
    }));
    addToTile(tile, option.object.index, quadrant);
    recentObjects.push(option.object.index);
    if (recentObjects.length > recentHistoryLength)
      recentObjects.shift();
    planned.push({ tile, option, quadrant });
  };

  for (const tile of tiles) {
    if (!tile.isForest || !tile.isOurs)
      continue;

    // Most tiles under a moving brush are already complete, and looking around is slow, so skip those
    const treeRoll = tileRoll(tile.location, Roll.HasTree);
    const quadrantRoll = tileRoll(tile.location, Roll.QuadrantCount);
    const mayNeedTree = !tile.hasTree && fullTile.length > 0 && (quarterTile.length === 0 || treeRoll < maxTreeChance);
    const mayNeedQuadrants = quarterTile.length > 0 && tile.usedQuadrants.size < quadrantCount(1, quadrantRoll);
    if (!mayNeedTree && !mayNeedQuadrants)
      continue;

    const surroundings = forest.lookAround(tile);
    const share = clamp(surroundings.share / targetShare);
    const crowding = clamp(share * 1.4); // Reaches 1 just inside the edge
    const edgeFactor = clamp((1 - share) * 2.3); // About 1 along a straight edge

    const treeChance = quarterTile.length === 0
      ? 1
      : (minTreeChance + crowding * (maxTreeChance - minTreeChance)) * (1 - 0.85 * edgeFactor * crowding);
    if (mayNeedTree
      && treeRoll < treeChance
      && (treeChance === 1 || surroundings.treeShare < treeChance)) {
      const targetHeight = minHeight + crowding * heightSpread;
      add(tile, fullTile, undefined, o => heightMultiplier(o.effectiveHeight, targetHeight, heightSigma));
    }

    if (mayNeedQuadrants) {
      const missing = quadrantCount(crowding, quadrantRoll) - tile.usedQuadrants.size;
      if (missing > 0) {
        const forestKeys = new Set(forest.neighbors(tile).filter(t => t.isForest).map(t => MapUtilities.tileKey(t.location)));
        rankQuadrants(MapUtilities.quadrantNeighborCounts(tile.location, forestKeys), edgeFactor)
          .filter(quadrant => !tile.usedQuadrants.has(quadrant))
          .slice(0, missing)
          .forEach(quadrant => add(tile, quarterTile, quadrant, () => 1));
      }
    }
  }

  if (planned.length === 0)
    return false;

  const errors = new PlacementErrors();
  withPlacementCheats(() => {
    for (const { tile, option, quadrant } of planned) {
      const key = MapUtilities.tileKey(tile.location);
      const pending = pendingObjects.get(key) ?? [];
      pending.push({ object: option.object.index, quadrant });
      pendingObjects.set(key, pending);
      placeObject(tile.location, groundHeight(tile.baseHeight, tile.slope, quadrant), option, quadrant ?? 0,
        () => errors.add(tile.location, option));
    }
  });
  errors.logRemaining();
  return true;
}

/** Returns how many quadrants of a tile to use. This never goes down as the forest around it gets denser. */
function quadrantCount(crowding: number, roll: number): number {
  return Math.round(clamp(1 + crowding * 2.2 + (roll - 0.5) * 1.2, 1, 4));
}

/**
 * Removes the palette's objects from the tiles, and nothing else. Only call this while executing a game action.
 * @returns Whether anything was removed.
 */
export function clearForest(locations: CoordsXY[], palette: Palette): boolean {
  const { fullTile, quarterTile } = resolveOptions(palette, objectManager.getAllObjects("small_scenery"));
  const objects = new Set([...fullTile, ...quarterTile].map(o => o.object.index));
  const removals: SmallSceneryRemoveArgs[] = [];

  // Read everything before removing anything, since tile elements can't be read safely after that
  for (const location of locations) {
    const key = MapUtilities.tileKey(location);
    if (pendingRemovals.has(key))
      continue;
    const { x, y } = MapUtilities.toMapCoords(location);
    for (const element of map.getTile(location.x, location.y).elements) {
      if (element.type === "small_scenery" && !element.isGhost && objects.has(element.object)) {
        removals.push({ x, y, z: element.baseZ, object: element.object, quadrant: element.quadrant });
        pendingRemovals.add(key);
      }
    }
  }

  // The server sends its removals to the clients
  if (network.mode !== "client") {
    let failures = 0;
    for (const args of removals) {
      // The game shows an error window for each action that fails, so check first
      context.queryAction("smallsceneryremove", args, result => {
        if (result.error === undefined || result.error === 0)
          context.executeAction("smallsceneryremove", args);
        else
          failures++;
      });
    }
    if (failures > 0)
      logger.warning(`${failures} objects couldn't be removed.`);
  }
  return removals.length > 0;
}

/** Reads tiles from the map, once each, into plain values. */
class ForestReader {
  private readonly tiles = new Map<number, ForestTile>();
  private readonly allScenery: Map<number, SmallSceneryObject>;
  private readonly paletteObjects: Set<number>;

  constructor(palette: PlacementOption[], allScenery: SmallSceneryObject[]) {
    this.allScenery = new Map(allScenery.map(o => [o.index, o]));
    this.paletteObjects = new Set(palette.map(o => o.object.index));
  }

  tileAt(x: number, y: number): ForestTile | undefined {
    const location = { x, y };
    if (!MapUtilities.isOnMap(location))
      return undefined;
    const key = y * map.size.x + x;
    let tile = this.tiles.get(key);
    if (!tile) {
      tile = this.read(location);
      this.tiles.set(key, tile);
    }
    return tile;
  }

  neighbors(tile: ForestTile): ForestTile[] {
    return MapUtilities.neighborTiles(tile.location)
      .map(l => this.tileAt(l.x, l.y))
      .filter(t => t !== undefined) as ForestTile[];
  }

  /**
   * Returns how much of the surroundings is forest, from 0 to 1.
   * `share` counts all land, so a path or the shore is an edge. `openShare` only counts land where forest can grow.
   * `treeShare` is how much of the forest has trees.
   */
  lookAround(tile: ForestTile): { share: number, openShare: number, treeShare: number } {
    let total = 0;
    let open = 0;
    let forest = 0;
    let trees = 0;
    for (let dy = -viewDistance; dy <= viewDistance; dy++) {
      for (let dx = -viewDistance; dx <= viewDistance; dx++) {
        if (dx === 0 && dy === 0)
          continue;
        total++;
        const other = this.tileAt(tile.location.x + dx, tile.location.y + dy);
        if (other?.isOpen) {
          open++;
          if (other.isForest)
            forest++;
          if (other.hasTree)
            trees++;
        }
      }
    }
    return {
      share: forest / total,
      openShare: open === 0 ? 0 : forest / open,
      treeShare: forest === 0 ? 0 : trees / forest
    };
  }

  private read(location: CoordsXY): ForestTile {
    const elements = map.getTile(location.x, location.y).elements.filter(e => !e.isGhost);
    const surfaces = elements.filter(e => e.type === "surface");
    const scenery = elements.filter(e => e.type === "small_scenery");
    const surface = surfaces[0];
    const pending = pendingObjects.get(MapUtilities.tileKey(location)) ?? [];
    const tile: ForestTile = {
      location,
      baseHeight: surface?.baseHeight ?? 0,
      slope: surface?.slope ?? 0,
      isOpen: surfaces.length === 1
        && surface.waterHeight <= surface.baseZ
        && surfaces.length + scenery.length === elements.length,
      isOurs: [...scenery, ...pending].every(e => this.paletteObjects.has(e.object)),
      hasTree: false,
      usedQuadrants: new Set(),
      objects: [],
      isForest: false
    };

    for (const element of scenery) {
      const object = this.allScenery.get(element.object);
      addToTile(tile, element.object, object && !isFullTile(object) ? element.quadrant : undefined);
    }
    for (const { object, quadrant } of pending) {
      addToTile(tile, object, quadrant);
    }
    return tile;
  }
}

function addToTile(tile: ForestTile, object: number, quadrant: number | undefined): void {
  if (quadrant === undefined)
    tile.hasTree = true;
  else
    tile.usedQuadrants.add(quadrant);
  tile.objects.push(object);
  tile.isForest = true;
}
