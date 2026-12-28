import Palette from "./palette";
import PaletteStorage from "./paletteStorage";
import { autumn } from "./presets/autumn";
import { coniferousForest } from "./presets/coniferousForest";
import { desert } from "./presets/desert";
import { highlands } from "./presets/highlands";
import { jungle } from "./presets/jungle";
import { mediterranean } from "./presets/mediterranean";
import { mixedWoodland } from "./presets/mixedWoodland";
import { pineForest } from "./presets/pineForest";
import { redwoodForest } from "./presets/redwoodForest";
import { snowyForest } from "./presets/snowyForest";
import { swamp } from "./presets/swamp";
import { tropicalCoast } from "./presets/tropicalCoast";

export abstract class PaletteFactory {
  public static palettes(): Palette[] {
    const palettes = [
      mixedWoodland,
      desert,
      swamp,
      coniferousForest,
      pineForest,
      snowyForest,
      autumn,
      jungle,
      mediterranean,
      highlands,
      redwoodForest,
      tropicalCoast,
      ...PaletteStorage.getStoredPalettes()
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
