import { maxBrushSize, maxDensity } from "../actions/sculptAction";
import { clamp } from "../helpers/mathUtilities";
import { PaletteType } from "../palettes/paletteType";

const settingsKey = "ForestForge.settings";

export type ToolType = "fill" | "sculpt";

export interface PaletteRef {
  name: string;
  type: PaletteType;
}

/** The player's last choices on the main tab. */
export interface Settings {
  palette?: PaletteRef;
  tool: ToolType;
  brushSize: number;
  density: number;
}

export function loadSettings(): Settings {
  const stored = context.sharedStorage.get<Partial<Settings>>(settingsKey, {});
  return {
    palette: stored.palette,
    tool: stored.tool === "sculpt" ? "sculpt" : "fill",
    brushSize: toRange(stored.brushSize, maxBrushSize, 1),
    density: toRange(stored.density, maxDensity, 10)
  };
}

/** Saves these settings and keeps the others. */
export function saveSettings(changes: Partial<Settings>): void {
  context.sharedStorage.set(settingsKey, { ...loadSettings(), ...changes });
}

function toRange(value: unknown, max: number, fallback: number): number {
  return typeof value === "number" ? clamp(Math.floor(value), 1, max) : fallback;
}
