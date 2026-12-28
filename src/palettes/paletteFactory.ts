import { coniferousForest } from "../presets/coniferousForest";
import { desert } from "../presets/desert";
import { mixedWoodland } from "../presets/mixedWoodland";
import { pineForest } from "../presets/pineForest";
import { snowyForest } from "../presets/snowyForest";
import { swamp } from "../presets/swamp";
import StorageService from "../services/storageService";
import Palette from "./Palette";

export abstract class PaletteFactory {
  public static palettes(): Palette[] {
    const palettes = [
      mixedWoodland,
      desert,
      swamp,
      coniferousForest,
      pineForest,
      snowyForest,
      ...StorageService.getStoredPalettes()
    ];
    palettes.sort((a, b) => a.name.localeCompare(b.name));
    return palettes;
  }

  public static uniqueName(name: string): string {
    const existingNames = new Set(this.palettes().map(p => p.name));
    if (!existingNames.has(name))
      return name;

    // Continue from an existing number, so "X 1" becomes "X 2" and not "X 1 1"
    const match = /^(.*\S) (\d+)$/.exec(name);
    const baseName = match ? match[1] : name;
    let number = match ? Number(match[2]) + 1 : 1;
    while (existingNames.has(`${baseName} ${number}`)) {
      number++;
    }
    return `${baseName} ${number}`;
  }
}
