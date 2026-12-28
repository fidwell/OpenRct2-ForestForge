import { MapUtilities } from "../helpers/mapUtilities";
import { clamp, randomFloat } from "../helpers/mathUtilities";
import { groundHeight } from "../helpers/slopeUtilities";
import * as logger from "../services/logger";
import { FillSettings } from "./fillSettings";
import { heightMultiplier, pickWeighted, PlacementErrors, PlacementOption, placeObject, rankQuadrants, resolveOptions, usableOptions } from "./placement";

const recentHistoryLength = 8;
const fringeWidth = 3;

/**
 * Fills the selection with scenery. Only call this while executing a game action.
 *
 * In a network game this runs on every machine, and each must make the same number of
 * `context.getRandom` calls or the game desyncs. Nothing that differs between machines (UI state,
 * ghost elements, action results) may affect whether a random number is drawn.
 */
export default function fillSelectionWithScenery(selection: CoordsXY[], settings: FillSettings): void {
  if (selection.length === 0)
    return;

  const allScenery = objectManager.getAllObjects("small_scenery");
  const { fullTile: resolvedFullTile, quarterTile: resolvedQuarterTile } = resolveOptions(settings.palette, allScenery);
  const fullTile = usableOptions(resolvedFullTile);
  const quarterTile = usableOptions(resolvedQuarterTile);

  if (fullTile.length === 0 && quarterTile.length === 0)
    return;

  const selectionKeys = new Set(selection.map(MapUtilities.tileKey));
  const boundaryDepths = computeBoundaryDepths(selection, selectionKeys);
  const placedKeys = new Map<string, string[]>();
  const fullTileTiles = new Set<string>();
  const usedQuadrants = new Map<string, Set<number>>();
  const recentKeys: string[] = [];
  const minHeight = fullTile.length > 0 ? Math.min(...fullTile.map(o => o.effectiveHeight)) : 0;
  const maxHeight = fullTile.length > 0 ? Math.max(...fullTile.map(o => o.effectiveHeight)) : 0;
  const heightSpread = Math.max(1, maxHeight - minHeight);
  const heightSigma = Math.max(1.5, heightSpread * 0.4);
  const errors = new PlacementErrors();

  const varietyMultiplier = (nearbyKeys: string[], option: PlacementOption): number => {
    let multiplier = 1;
    if (nearbyKeys.some(key => placedKeys.get(key)?.includes(option.key)))
      multiplier *= 0.25;
    if (recentKeys.includes(option.key))
      multiplier *= 0.35;
    return multiplier;
  };

  const pick = (options: PlacementOption[], multiplier: (option: PlacementOption) => number): PlacementOption =>
    pickWeighted(options, options.map(o => o.weight * multiplier(o)));

  const record = (location: CoordsXY, option: PlacementOption): void => {
    const key = MapUtilities.tileKey(location);
    const keys = placedKeys.get(key);
    if (keys)
      keys.push(option.key);
    else
      placedKeys.set(key, [option.key]);

    recentKeys.push(option.key);
    if (recentKeys.length > recentHistoryLength)
      recentKeys.shift();
  };

  for (const location of selection) {
    // Naive density implementation (for now)
    if (context.getRandom(1, 11) > settings.density) // max is exclusive
      continue;

    const tileKey = MapUtilities.tileKey(location);
    const tileHere = map.getTile(location.x, location.y);
    const surfaces = tileHere.elements.filter(e => e.type === "surface");
    if (surfaces.length !== 1) {
      logger.error("Found either no surfaces or more than one.");
      continue;
    }

    const surface = surfaces[0];
    if (surface.waterHeight > surface.baseZ)
      continue;

    // Don't write on a tile that already has stuff
    if (tileHere.elements.some(e => e.type !== "surface" && !e.isGhost))
      continue;

    // Read everything needed from the tile before placing anything. Placing an object moves the tile's
    // elements in memory, and reading the old references after that can crash the game.
    const { baseHeight, slope } = surface;

    const density = MapUtilities.numberOfSelectedNeighbors(location, selectionKeys) / 8;
    const depth = boundaryDepths.get(MapUtilities.tileKey(location)) ?? fringeWidth;
    const edgeFactor = clamp(1 - depth / fringeWidth);
    const nearbyKeys = [MapUtilities.tileKey(location), ...MapUtilities.neighborTiles(location).map(MapUtilities.tileKey)];
    const fullTileChance = fullTile.length === 0
      ? 0
      : quarterTile.length === 0
        ? 1
        : (0.08 + density * 0.55) * (1 - 0.85 * edgeFactor * density);

    if (!fullTileTiles.has(tileKey) && randomFloat() < fullTileChance) {
      const targetHeight = minHeight + density * heightSpread;
      const option = pick(fullTile, o =>
        heightMultiplier(o.effectiveHeight, targetHeight, heightSigma) * varietyMultiplier(nearbyKeys, o)
      );
      placeObject(location, groundHeight(baseHeight, slope, undefined), option, 0, () => errors.add(location, option));
      record(location, option);
      fullTileTiles.add(tileKey);
    }

    if (quarterTile.length > 0) {
      const neighborCounts = MapUtilities.quadrantNeighborCounts(location, selectionKeys);
      const quadrantsUsedHere = usedQuadrants.get(tileKey) ?? new Set<number>();
      for (const quadrant of chooseQuadrants(neighborCounts, density, edgeFactor)) {
        if (quadrantsUsedHere.has(quadrant))
          continue;
        quadrantsUsedHere.add(quadrant);
        const option = pick(quarterTile, o => varietyMultiplier(nearbyKeys, o));
        placeObject(location, groundHeight(baseHeight, slope, quadrant), option, quadrant, () => errors.add(location, option));
        record(location, option);
      }
      usedQuadrants.set(tileKey, quadrantsUsedHere);
    }
  }

  errors.logRemaining();
}

// Breadth-first erosion from the selection's outer boundary inward.
// - Depth 0 tiles touch unselected space.
// - Higher depths are deeper inside the selection.
function computeBoundaryDepths(selection: CoordsXY[], selectionKeys: Set<string>): Map<string, number> {
  const depths = new Map<string, number>();
  const queue: CoordsXY[] = [];

  for (const tile of selection) {
    if (MapUtilities.neighborTiles(tile).some(neighbor => !selectionKeys.has(MapUtilities.tileKey(neighbor)))) {
      depths.set(MapUtilities.tileKey(tile), 0);
      queue.push(tile);
    }
  }

  for (let i = 0; i < queue.length; i++) {
    const tile = queue[i];
    const nextDepth = (depths.get(MapUtilities.tileKey(tile)) ?? 0) + 1;
    for (const neighbor of MapUtilities.neighborTiles(tile)) {
      const neighborKey = MapUtilities.tileKey(neighbor);
      if (selectionKeys.has(neighborKey) && !depths.has(neighborKey)) {
        depths.set(neighborKey, nextDepth);
        queue.push(neighbor);
      }
    }
  }
  return depths;
}

function chooseQuadrants(neighborCounts: number[], density: number, edgeFactor: number): number[] {
  const count = Math.round(clamp(1 + density * 2.2 + edgeFactor * 1.1 + (randomFloat() - 0.5) * 1.2, 1, 4));
  return rankQuadrants(neighborCounts, edgeFactor).slice(0, count);
}
