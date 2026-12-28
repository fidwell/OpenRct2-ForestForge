import { MapUtilities } from "../helpers/mapUtilities";
import Palette from "../palettes/Palette";
import { PaletteType } from "../palettes/PaletteType";
import SceneryDesc from "../palettes/sceneryDesc";
import { FillSettings } from "./fillSettings";
import { withPlacementCheats } from "./placementCheats";
import fillSelectionWithScenery, { resolveOptions } from "./selectionFiller";

const actionName = "forestforge.fill";
const errorTitle = "ForestForge";

// Mirrors GameActions::Status in OpenRCT2
const statusInvalidParameters = 1;
const statusDisallowed = 2;

interface FillObject {
  readonly identifier: string;
  readonly weight: number;
  readonly primaryColour: number;
  readonly verticalOffset: number;
}

// Custom palettes only exist on the machine of the player who made them, so the objects are sent in full.
interface FillArgs {
  readonly tiles: number[]; // Flattened x, y pairs, to keep the network packet small
  readonly density: number;
  readonly objects: FillObject[];
}

/**
 * Registers the game action that fills a selection. Every machine in a network game runs it on the
 * same tick, which is what allows it to use the shared random number generator.
 */
export function registerFillAction(): void {
  context.registerAction<FillArgs>(actionName, queryFill, executeFill);
}

/**
 * Asks the game to fill the selection. Call this from UI code.
 * @returns Whether the request was made. If not, the user can fix the problem and try again.
 */
export function requestFill(selection: CoordsXY[], settings: FillSettings): boolean {
  if (selection.length === 0) {
    ui.showError(errorTitle, "Select some tiles first.");
    return false;
  }

  const { fullTile, quarterTile } = resolveOptions(settings.palette, objectManager.getAllObjects("small_scenery"));
  const options = [...fullTile, ...quarterTile];
  if (!options.some(o => o.weight > 0)) {
    ui.showError(errorTitle, settings.palette.objects.length === 0
      ? "This palette has no objects."
      : options.length === 0
        ? "None of this palette's objects are in this park."
        : "Invalid weights for foliage selection.");
    return false;
  }

  // The server checks this too, but its error isn't shown to the client.
  if (network.mode === "client" && !canPlaceScenery(network.currentPlayer.id)) {
    ui.showError(errorTitle, "You don't have permission to place scenery.");
    return false;
  }

  const args: FillArgs = {
    tiles: selection.reduce<number[]>((tiles, tile) => {
      tiles.push(tile.x, tile.y);
      return tiles;
    }, []),
    density: settings.density,
    objects: settings.palette.objects.map(o => ({
      identifier: o.identifier,
      weight: o.weight,
      primaryColour: o.primaryColour,
      verticalOffset: o.verticalOffset
    }))
  };
  context.executeAction(actionName, args);
  return true;
}

function queryFill(event: GameActionEventArgs<FillArgs>): GameActionResult {
  if (!isValid(event.args)) {
    return { error: statusInvalidParameters, errorTitle, errorMessage: "Invalid fill request." };
  }
  // The game doesn't check permissions for custom actions. Only the server decides, so that clients can't disagree.
  if (network.mode === "server" && !canPlaceScenery(event.player)) {
    return { error: statusDisallowed, errorTitle, errorMessage: "No permission to place scenery." };
  }
  return {};
}

function executeFill(event: GameActionEventArgs<FillArgs>): GameActionResult {
  const { tiles, density, objects } = event.args;
  const selection: CoordsXY[] = [];
  for (let i = 0; i < tiles.length; i += 2) {
    selection.push({ x: tiles[i], y: tiles[i + 1] });
  }
  const palette = new Palette(
    "",
    objects.map(o => new SceneryDesc(o.identifier, o.weight, o.primaryColour, o.verticalOffset)),
    PaletteType.Custom);
  withPlacementCheats(() => fillSelectionWithScenery(selection, new FillSettings(palette, density)));
  return {};
}

function canPlaceScenery(playerId: number): boolean {
  const player = network.getPlayer(playerId);
  const group = player ? network.getGroup(player.group) : undefined;
  return group ? group.permissions.includes("scenery") : false;
}

// Arguments can come from another player, so don't trust them.
function isValid(args: FillArgs): boolean {
  if (!args || !Array.isArray(args.tiles) || !Array.isArray(args.objects))
    return false;
  if (args.tiles.length % 2 !== 0 || !Number.isInteger(args.density))
    return false;
  for (let i = 0; i < args.tiles.length; i += 2) {
    const tile = { x: args.tiles[i], y: args.tiles[i + 1] };
    if (!Number.isInteger(tile.x) || !Number.isInteger(tile.y) || !MapUtilities.isOnMap(tile))
      return false;
  }
  return args.objects.every(o => !!o
    && typeof o.identifier === "string"
    && Number.isFinite(o.weight)
    && Number.isInteger(o.primaryColour)
    && Number.isInteger(o.verticalOffset));
}
