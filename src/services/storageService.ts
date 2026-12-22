import Palette from "../palettes/Palette";
import { PaletteType } from "../palettes/PaletteType";

const pluginNamespace = "ForestForge";
const palettesKey = `${pluginNamespace}.palettes`;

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
    context.sharedStorage.set(palettesKey, storedPalettes);
    this.notifyChange();
  }

  public static removePalette(name: string) {
    const storedStuff = context.sharedStorage.get<Palette[]>(palettesKey, []);
    this.setStoredPalettes(storedStuff.filter(p => p.name !== name));
    this.notifyChange();
  }

  public static setStoredPalettes(palettes: Palette[]) {
    context.sharedStorage.set(palettesKey, palettes);
  }

  public static getStoredPalettes(): Palette[] {
    return context.sharedStorage.get<Palette[]>(palettesKey, []);
  }

  private static notifyChange(): void {
    this.changeListeners.forEach((listener) => listener());
  }
}
