import { Colour } from "openrct2-flexui";
import Palette from "../palettes/Palette";
import { PaletteType } from "../palettes/PaletteType";
import SceneryDesc from "../palettes/sceneryDesc";

const pluginNamespace = "ForestForge";
const palettesKey = `${pluginNamespace}.palettes`;

type StoredSceneryDesc = {
  identifier: string;
  weight: number;
  primaryColour: Colour;
  secondaryColour: Colour;
  tertiaryColour: Colour;
  verticalOffset: number;
};

type StoredPalette = {
  name: string;
  type?: PaletteType;
  objects?: StoredSceneryDesc[];
};

export default class StorageService {
  private static readonly changeListeners = new Set<() => void>();

  public static subscribe(listener: () => void): () => void {
    this.changeListeners.add(listener);
    return () => {
      this.changeListeners.delete(listener);
    };
  }

  public static storePalette(palette: Palette) {
    if (palette.type === PaletteType.BuiltIn)
      return;

    const storedPalettes = StorageService.getStoredPalettes()
      .filter(p => p.name !== palette.name);
    storedPalettes.push(palette);
    this.setStoredPalettes(storedPalettes);
    this.notifyChange();
  }

  public static removePalette(name: string) {
    this.setStoredPalettes(this.getStoredPalettes().filter(p => p.name !== name));
    this.notifyChange();
  }

  public static setStoredPalettes(palettes: Palette[]) {
    context.sharedStorage.set(palettesKey, this.toStoredPalettes(palettes));
  }

  public static getStoredPalettes(): Palette[] {
    const stored = context.sharedStorage.get<StoredPalette[]>(palettesKey, []);
    if (!Array.isArray(stored))
      return [];

    return stored
      .filter((p): p is StoredPalette => !!p && typeof p.name === "string")
      .map((p) => new Palette(
        p.name,
        Array.isArray(p.objects)
          ? p.objects
            .filter((o): o is StoredSceneryDesc => !!o && typeof o.identifier === "string" && typeof o.weight === "number")
            .map((o) => new SceneryDesc(o.identifier, o.weight, o))
          : [],
        p.type ?? PaletteType.Custom
      ));
  }

  private static toStoredPalettes(palettes: Palette[]): StoredPalette[] {
    return palettes.map((p) => ({
      name: p.name,
      type: p.type,
      objects: p.objects.map((o) => ({
        identifier: o.identifier,
        weight: o.weight,
        primaryColour: o.primaryColour,
        secondaryColour: o.secondaryColour,
        tertiaryColour: o.tertiaryColour,
        verticalOffset: o.verticalOffset
      }))
    }));
  }

  private static notifyChange(): void {
    this.changeListeners.forEach((listener) => listener());
  }
}
