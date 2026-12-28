import { FillSettings } from "../forest/fillSettings";
import { clearForest, finishPendingChanges, growForest } from "../forest/sculptor";
import { MapUtilities } from "../helpers/mapUtilities";
import Palette from "../palettes/palette";
import { areObjectsValid, areTilesValid, checkRequest, errorTitle, findProblem, flattenTiles, RequestObject, toPalette, toRequestObjects, unflattenTiles } from "./sceneryRequest";

const actionName = "forestforge.sculpt";
const finishActionName = "forestforge.sculptfinish";

export const maxBrushSize = 25;
export const maxDensity = 10;

/** The settings of one brush stroke, from pressing the mouse button to releasing it. */
export interface SculptStroke {
  readonly mode: "add" | "remove";
  readonly brushSize: number;
  readonly density: number;
  readonly objects: RequestObject[];
}

interface SculptArgs extends SculptStroke {
  readonly path: number[]; // The tiles the brush moved over, as flattened x, y pairs
}

/** Registers the game actions for sculpting. See `registerFillAction` for why these are needed. */
export function registerSculptActions(): void {
  context.registerAction<SculptArgs>(actionName, querySculpt, executeSculpt);
  context.registerAction(finishActionName, () => ({}), () => {
    finishPendingChanges();
    return {};
  });
}

/**
 * Prepares a stroke. Call this from UI code.
 * @returns The stroke, or undefined if the user was shown why it can't be made.
 */
export function beginStroke(palette: Palette | undefined, mode: "add" | "remove", brushSize: number, density: number): SculptStroke | undefined {
  const objects = palette ? toRequestObjects(palette) : [];
  const problem = palette ? findProblem(palette, objects, mode === "add") : "Choose a palette first.";
  if (problem) {
    ui.showError(errorTitle, problem);
    return undefined;
  }
  return { mode, brushSize, density, objects };
}

/** Asks the game to sculpt the forest along a part of a stroke. Call this from UI code. */
export function requestSculpt(stroke: SculptStroke, path: CoordsXY[]): void {
  const args: SculptArgs = { ...stroke, path: flattenTiles(path) };
  context.executeAction(actionName, args);
}

function querySculpt(event: GameActionEventArgs<SculptArgs>): GameActionResult {
  const { args } = event;
  return checkRequest(event.player, !!args
    && areTilesValid(args.path)
    && (args.mode === "add" || args.mode === "remove")
    && isIntegerInRange(args.brushSize, maxBrushSize)
    && isIntegerInRange(args.density, maxDensity)
    && areObjectsValid(args.objects));
}

function executeSculpt(event: GameActionEventArgs<SculptArgs>): GameActionResult {
  const { path, mode, brushSize, density, objects } = event.args;
  const tiles = MapUtilities.brushTilesAlong(unflattenTiles(path), brushSize);
  const palette = toPalette(objects);

  const madeChanges = mode === "add"
    ? growForest(tiles, new FillSettings(palette, density))
    : clearForest(tiles, palette);

  // This runs on every machine after the changes above, which may still be in the queue.
  if (madeChanges && network.mode !== "client") {
    context.executeAction(finishActionName, {});
  }
  return {};
}

function isIntegerInRange(value: number, max: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= max;
}
