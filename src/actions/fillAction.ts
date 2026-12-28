import { FillSettings } from "../forest/fillSettings";
import { withPlacementCheats } from "../forest/placementCheats";
import fillSelectionWithScenery from "../forest/selectionFiller";
import { areObjectsValid, areTilesValid, checkRequest, errorTitle, findProblem, flattenTiles, RequestObject, toPalette, toRequestObjects, unflattenTiles } from "./sceneryRequest";

const actionName = "forestforge.fill";

interface FillArgs {
  readonly tiles: number[]; // Flattened x, y pairs
  readonly density: number;
  readonly objects: RequestObject[];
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
  const objects = toRequestObjects(settings.palette);
  const problem = selection.length === 0
    ? "Select some tiles first."
    : findProblem(settings.palette, objects, true);
  if (problem) {
    ui.showError(errorTitle, problem);
    return false;
  }

  const args: FillArgs = { tiles: flattenTiles(selection), density: settings.density, objects };
  context.executeAction(actionName, args);
  return true;
}

function queryFill(event: GameActionEventArgs<FillArgs>): GameActionResult {
  const { args } = event;
  return checkRequest(event.player,
    !!args && areTilesValid(args.tiles) && Number.isInteger(args.density) && areObjectsValid(args.objects));
}

function executeFill(event: GameActionEventArgs<FillArgs>): GameActionResult {
  const { tiles, density, objects } = event.args;
  withPlacementCheats(() =>
    fillSelectionWithScenery(unflattenTiles(tiles), new FillSettings(toPalette(objects), density)));
  return {};
}
