import { store } from "openrct2-flexui";
import Palette from "../palettes/palette";
import { PaletteFactory } from "../palettes/paletteFactory";
import PaletteStorage from "../palettes/paletteStorage";
import { loadSettings, PaletteRef, saveSettings } from "./settings";

export class PaletteSelectionModel {
  readonly names = store<string[]>([]);
  readonly selectedIndex = store<number>(-1);
  readonly selectedCell = store<RowColumn | null>(null);

  private palettes: Palette[] = [];
  private pendingSelection: PaletteRef | null = null;
  private suppressCellSync = false;

  constructor() {
    this.refresh(loadSettings().palette);
    PaletteStorage.subscribe(() => {
      this.refresh();
      this.saveSelection(); // The index may be unchanged, in which case its subscribers aren't notified
    });

    this.selectedIndex.subscribe((index) => {
      this.syncSelectedCell(index);
      this.saveSelection();
    });

    this.selectedCell.subscribe((cell) => {
      if (this.suppressCellSync)
        return;
      const row = cell?.row ?? -1;
      if (row !== this.selectedIndex.get()) {
        this.selectedIndex.set(row);
      }
    });
  }

  getPalettes(): Palette[] {
    return this.palettes;
  }

  getSelectedPalette(): Palette | undefined {
    const index = this.selectedIndex.get();
    return index >= 0 ? this.palettes[index] : undefined;
  }

  requestSelection(ref: PaletteRef | null): void {
    this.pendingSelection = ref;
  }

  selectIndex(index: number): void {
    if (index < 0 || index >= this.palettes.length) {
      this.selectedIndex.set(-1);
      return;
    }
    this.selectedIndex.set(index);
  }

  refresh(preferred?: PaletteRef | null): void {
    const previous = preferred ?? this.pendingSelection ?? this.getRef(this.getSelectedPalette());
    this.pendingSelection = null;

    this.palettes = PaletteFactory.palettes();
    this.names.set(this.palettes.map(p => p.name));

    if (this.palettes.length === 0) {
      this.selectedIndex.set(-1);
      this.syncSelectedCell(-1);
      return;
    }

    if (previous) {
      const index = this.palettes.findIndex(p => p.name === previous.name && p.type === previous.type);
      if (index >= 0) {
        this.selectedIndex.set(index);
        this.syncSelectedCell(index);
        return;
      }
    }

    this.selectedIndex.set(0);
    this.syncSelectedCell(0);
  }

  /** Remembers the selected palette for the next time the plugin starts. */
  private saveSelection(): void {
    const selected = this.getRef(this.getSelectedPalette());
    const saved = loadSettings().palette;
    if (selected && (selected.name !== saved?.name || selected.type !== saved.type)) {
      saveSettings({ palette: selected });
    }
  }

  private getRef(palette: Palette | undefined): PaletteRef | null {
    if (!palette)
      return null;
    return { name: palette.name, type: palette.type };
  }

  private syncSelectedCell(index: number): void {
    this.suppressCellSync = true;
    this.selectedCell.set(index >= 0 ? { row: index, column: 0 } : null);
    this.suppressCellSync = false;
  }
}
