import simplify from "../helpers/identifierHelper";
import { MapUtilities } from "../helpers/mapUtilities";
import { randomFloat } from "../helpers/mathUtilities";
import Palette from "../palettes/Palette";
import SceneryDesc from "../palettes/sceneryDesc";
import * as logger from "../services/logger";

const fullTileFlag = 1 << 0;
const maxLoggedPlacementErrors = 5;
const minPlacementHeight = 1; // The game treats z = 0 as "place on the surface"

export interface PlacementOption {
  readonly key: string;
  readonly desc: SceneryDesc;
  readonly object: SmallSceneryObject;
  readonly effectiveHeight: number;
  readonly weight: number;
}

export function resolveOptions(palette: Palette, allScenery: SmallSceneryObject[]): { fullTile: PlacementOption[]; quarterTile: PlacementOption[] } {
  const fullTile: PlacementOption[] = [];
  const quarterTile: PlacementOption[] = [];

  for (const desc of palette.objects) {
    const object = getSceneryObject(desc, allScenery);
    if (object === undefined)
      continue;

    const option: PlacementOption = {
      key: `${object.identifier}|${desc.primaryColour}|${desc.secondaryColour}|${desc.tertiaryColour}|${desc.verticalOffset}`,
      desc,
      object,
      effectiveHeight: (object.height >> 3) - desc.verticalOffset,
      weight: Math.max(0, desc.weight)
    };
    (isFullTile(object) ? fullTile : quarterTile).push(option);
  }
  return { fullTile, quarterTile };
}

export function usableOptions(options: PlacementOption[]): PlacementOption[] {
  return options.filter(option => option.weight > 0);
}

function getSceneryObject(scenery: SceneryDesc, allScenery: SmallSceneryObject[]): SmallSceneryObject | undefined {
  const sceneryObjectMatches = allScenery.filter(s => s.identifier === scenery.identifier);
  if (sceneryObjectMatches.length === 0) {
    logger.error(`Scenery identifier ${scenery.identifier} could not be found.`);
    return undefined;
  }
  if (sceneryObjectMatches.length > 1) {
    logger.warning(`Scenery identifier ${scenery.identifier} matched multiple objects; using the first match.`);
  }
  return sceneryObjectMatches[0];
}

export function isFullTile(obj: SmallSceneryObject): boolean {
  return (obj.flags & fullTileFlag) !== 0;
}

export function pickWeighted(options: PlacementOption[], weights: number[]): PlacementOption {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total <= 0)
    return options[0];

  let value = randomFloat() * total;
  for (let i = 0; i < options.length; i++) {
    value -= weights[i];
    if (value < 0)
      return options[i];
  }
  return options[options.length - 1];
}

/** Orders the quadrants of a tile from best to worst for the next object. */
export function rankQuadrants(neighborCounts: number[], edgeFactor: number): number[] {
  // Inside, favor quadrants bordering selected tiles for continuity. Near the outer
  // boundary, favor outward quadrants so small scenery forms a visible fringe.
  return [0, 1, 2, 3]
    .map(quadrant => ({
      quadrant,
      score: (0.6 + neighborCounts[quadrant] * 0.25 + edgeFactor * (3 - neighborCounts[quadrant]) * 0.5) * (0.6 + randomFloat())
    }))
    .sort((a, b) => b.score - a.score)
    .map(entry => entry.quadrant);
}

export function heightMultiplier(height: number, targetHeight: number, sigma: number): number {
  const diff = height - targetHeight;
  return 0.2 + 0.8 * Math.exp(-(diff * diff) / (2 * sigma * sigma));
}

/** Logs objects that couldn't be placed, without flooding the console. */
export class PlacementErrors {
  private count = 0;

  add(location: CoordsXY, option: PlacementOption): void {
    this.count++;
    if (this.count <= maxLoggedPlacementErrors) {
      logger.error(`Couldn't place object ${simplify(option.object.identifier)} at ${location.x},${location.y} with vertical offset ${option.desc.verticalOffset}.`);
    }
  }

  logRemaining(): void {
    if (this.count > maxLoggedPlacementErrors) {
      logger.warning(`${this.count - maxLoggedPlacementErrors} more placements failed.`);
    }
  }
}

/** Places an object. Only call this while executing a game action, and on every machine. */
export function placeObject(
  location: CoordsXY,
  ground: number,
  option: PlacementOption,
  quadrant: number,
  onError: () => void) {
  const mapCoords = MapUtilities.toMapCoords(location);
  // On very low land, bury the object only as deep as the map allows
  const height = Math.max(minPlacementHeight, ground - option.desc.verticalOffset);
  // The game draws supports under objects with an explicit height, which can show on slopes. Placing
  // on the surface (z = 0) avoids that, like when placing scenery by hand.
  const z = option.desc.verticalOffset === 0 ? 0 : height << 3;
  const args = <SmallSceneryPlaceArgs>{
    x: mapCoords.x,
    y: mapCoords.y,
    z,
    direction: context.getRandom(0, 4),
    object: option.object.index,
    quadrant: quadrant,
    primaryColour: option.desc.primaryColour,
    secondaryColour: option.desc.secondaryColour,
    tertiaryColour: option.desc.tertiaryColour
  };

  // The server sends its placements to the clients. If they also placed objects themselves,
  // everything would be placed once per player.
  if (network.mode === "client")
    return;

  context.queryAction("smallsceneryplace", args, (result: GameActionResult) => {
    if (result.error === undefined || result.error === 0) {
      context.executeAction("smallsceneryplace", args);
    } else {
      onError();
    }
  });
}
