import { MapUtilities } from "../helpers/mapUtilities";
import Palette from "../palettes/palette";
import { PaletteType } from "../palettes/paletteType";
import SceneryDesc from "../palettes/sceneryDesc";
import { loadedScenery } from "../scenery/loadedScenery";

// What the plugin's game actions have in common

export const errorTitle = "ForestForge";

// Mirrors GameActions::Status in OpenRCT2
const statusInvalidParameters = 1;
const statusDisallowed = 2;

// Custom palettes only exist on the machine of the player who made them, so the objects are sent in full.
export interface RequestObject {
  readonly identifier: string;
  readonly weight: number;
  readonly primaryColour: number;
  readonly secondaryColour: number;
  readonly tertiaryColour: number;
  readonly verticalOffset: number;
}

/** Returns the palette's objects that are in this park. */
export function toRequestObjects(palette: Palette): RequestObject[] {
  const loaded = loadedScenery();
  return palette.objects
    .filter(o => loaded.has(o.identifier))
    .map(o => ({
      identifier: o.identifier,
      weight: o.weight,
      primaryColour: o.primaryColour,
      secondaryColour: o.secondaryColour,
      tertiaryColour: o.tertiaryColour,
      verticalOffset: o.verticalOffset
    }));
}

export function toPalette(objects: RequestObject[]): Palette {
  return new Palette(
    "",
    objects.map(o => new SceneryDesc(o.identifier, o.weight, o)),
    PaletteType.Custom);
}

/** Flattens tiles into x, y pairs, to keep the network packet small. */
export function flattenTiles(tiles: CoordsXY[]): number[] {
  const values: number[] = [];
  for (const tile of tiles) {
    values.push(tile.x, tile.y);
  }
  return values;
}

export function unflattenTiles(values: number[]): CoordsXY[] {
  const tiles: CoordsXY[] = [];
  for (let i = 0; i < values.length; i += 2) {
    tiles.push({ x: values[i], y: values[i + 1] });
  }
  return tiles;
}

/**
 * Explains why the player can't place or remove these objects now, or returns undefined if they can.
 * @param isPlacing Whether objects will be placed, which needs at least one with a weight.
 */
export function findProblem(palette: Palette, objects: RequestObject[], isPlacing: boolean): string | undefined {
  if (palette.objects.length === 0)
    return "This palette has no objects.";
  if (objects.length === 0)
    return "None of this palette's objects are in this park.";
  if (isPlacing && !objects.some(o => o.weight > 0))
    return "Invalid weights for foliage selection.";
  // The server checks this too, but its error isn't shown to the client.
  if (network.mode === "client" && !canChangeScenery(network.currentPlayer.id))
    return `You don't have permission to ${isPlacing ? "place" : "remove"} scenery.`;
  // The game would run our action, but refuse everything it tries to place or remove
  if (context.paused && !cheats.buildInPauseMode)
    return "Unpause the game first.";
  return undefined;
}

/** Decides whether a requested action may run. Use this in the action's query. */
export function checkRequest(playerId: number, isValid: boolean): GameActionResult {
  if (!isValid) {
    return { error: statusInvalidParameters, errorTitle, errorMessage: "Invalid request." };
  }
  // The game doesn't check permissions for custom actions. Only the server decides, so that clients can't disagree.
  if (network.mode === "server" && !canChangeScenery(playerId)) {
    return { error: statusDisallowed, errorTitle, errorMessage: "No permission to change scenery." };
  }
  return {};
}

// The game uses the same permission for placing and removing
function canChangeScenery(playerId: number): boolean {
  const player = network.getPlayer(playerId);
  const group = player ? network.getGroup(player.group) : undefined;
  return group ? group.permissions.includes("scenery") : false;
}

// Arguments can come from another player, so don't trust them.

export function areTilesValid(values: number[]): boolean {
  if (!Array.isArray(values) || values.length % 2 !== 0)
    return false;
  return values.every(Number.isInteger)
    && unflattenTiles(values).every(MapUtilities.isOnMap);
}

export function areObjectsValid(objects: RequestObject[]): boolean {
  return Array.isArray(objects) && objects.every(o => !!o
    && typeof o.identifier === "string"
    && Number.isFinite(o.weight)
    && Number.isInteger(o.primaryColour)
    && Number.isInteger(o.secondaryColour)
    && Number.isInteger(o.tertiaryColour)
    && Number.isInteger(o.verticalOffset));
}
