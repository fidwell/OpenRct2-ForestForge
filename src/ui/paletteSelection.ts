import { store } from "openrct2-flexui";
import Palette from "../palettes/Palette";
import { PaletteFactory } from "../palettes/paletteFactory";
import { PaletteType } from "../palettes/PaletteType";
import StorageService from "../services/storageService";

export interface PaletteRef {
  name: string;
  type: PaletteType;
}

export class PaletteSelectionModel {
  readonly names = store<string[]>([]);
  readonly selectedIndex = store<number>(-1);
  readonly selectedCell = store<RowColumn | null>(null);

  private palettes: Palette[] = [];
  private pendingSelection: PaletteRef | null = null;
  private suppressCellSync = false;

  constructor() {
    this.refresh();
    StorageService.subscribe(() => this.refresh());

    this.selectedIndex.subscribe((index) => {
      this.syncSelectedCell(index);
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

  selectByRef(ref: PaletteRef): void {
    const index = this.palettes.findIndex(p => p.name === ref.name && p.type === ref.type);
    this.selectIndex(index);
  }

  refresh(preferred?: PaletteRef | null): void {
    const previous = preferred ?? this.pendingSelection ?? this.getRef(this.getSelectedPalette());
    this.pendingSelection = null;

    this.palettes = PaletteFactory.palettes();
    this.names.set(this.palettes.map(p => p.name));

    if (this.palettes.length === 0) {
      this.selectedIndex.set(-1);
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

    const current = this.selectedIndex.get();
    const clamped = Math.min(Math.max(current, 0), this.palettes.length - 1);
    this.selectedIndex.set(clamped);
    this.syncSelectedCell(clamped);
  }

  private getRef(palette: Palette | undefined): PaletteRef | null {
    if (!palette)
      return null;
    return { name: palette.name, type: palette.type };
  }

  private syncSelectedCell(index: number): void {
    const next = index >= 0 ? { row: index, column: 0 } : null;
    const current = this.selectedCell.get();
    if ((current?.row ?? -1) === (next?.row ?? -1) && (current?.column ?? 0) === (next?.column ?? 0))
      return;

    this.suppressCellSync = true;
    this.selectedCell.set(next);
    this.suppressCellSync = false;
  }
}
