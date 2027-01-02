import { store, WritableStore } from "openrct2-flexui";
import identifierHelper from "../helpers/identifierHelper";
import Palette from "../palettes/palette";
import { PaletteFactory } from "../palettes/paletteFactory";
import PaletteStorage from "../palettes/paletteStorage";
import { PaletteType } from "../palettes/paletteType";
import SceneryDesc from "../palettes/sceneryDesc";
import { describeMissing, loadedScenery } from "../scenery/loadedScenery";
import { startEyedropper, stopEyedropper } from "../tools/eyedropper";
import showConfirm, { closeConfirm } from "./dialogs/confirm";
import { showExport, showImport } from "./dialogs/paletteSharing";
import showRenamer from "./dialogs/renamer";
import { ObjectDetails } from "./objectDetails";
import { PaletteSelectionModel } from "./paletteSelection";
import { PaletteRef } from "./settings";

const noPalette = new Palette("", []);

/** The state of the palette tab, and everything the player can do there. `PaletteTab` shows it. */
export class PaletteEditor {
  readonly paletteRows = store<ListViewItem[]>([]);
  readonly hasNoPalette = store<boolean>(true);
  readonly isReadOnly = store<boolean>(true); // Built-in palettes can't be changed
  readonly hint = store<string>("");

  readonly objectRows = store<string[][]>([]);
  readonly selectedObjectCell = store<RowColumn | null>(null);
  readonly objectDetails = new ObjectDetails();

  readonly isPickingNew = store<boolean>(false);
  readonly isPickingReplacement = store<boolean>(false);

  private palette = noPalette;
  private objectIndex = -1;
  private pickerSelection = ""; // What was selected when the eyedropper was started

  /** @param beforePicking Called before the eyedropper starts. */
  constructor(private readonly model: PaletteSelectionModel, private readonly beforePicking: () => void) {
    model.names.subscribe(() => this.refreshPaletteRows());
    model.selectedIndex.subscribe(() => {
      this.showPalette(model.getSelectedPalette());
      this.stopPickingIfSelectionChanged();
    });

    this.refreshPaletteRows();
    this.showPalette(model.getSelectedPalette());
  }

  // ---- Palettes ----

  createPalette(): void {
    showRenamer("", name => this.addPalette(name, []));
  }

  /** @returns The name that the palette was given, since the preferred one may be taken. */
  addPalette(preferredName: string, objects: SceneryDesc[]): string {
    const palette = this.newPalette(preferredName, objects);
    this.savePalette(palette);
    return palette.name;
  }

  renamePalette(): void {
    const target = this.selectedPaletteRef();
    showRenamer(target.name, name => {
      const palette = this.findEditablePalette(target);
      if (!palette)
        return;
      stopEyedropper();
      PaletteStorage.removePalette(target.name);
      this.addPalette(name, palette.objects);
    });
  }

  copyPalette(): void {
    this.addPalette(`${this.palette.name} copy`, this.palette.objects);
  }

  deletePalette(): void {
    const target = this.selectedPaletteRef();
    showConfirm(`Delete palette "${target.name}"?`, () => {
      const palette = this.findEditablePalette(target);
      if (!palette)
        return;
      const index = this.model.selectedIndex.get();
      const wasSelected = this.model.getSelectedPalette() === palette;
      stopEyedropper();
      PaletteStorage.removePalette(target.name);
      if (wasSelected) {
        this.model.selectIndex(Math.min(index, this.model.getPalettes().length - 1));
        // The index may be unchanged, in which case its subscribers aren't notified
        this.showPalette(this.model.getSelectedPalette());
      }
    });
  }

  exportPalette(): void {
    showExport(this.palette);
  }

  importPalette(): void {
    showImport(({ name, objects }) => this.addPalette(name, objects));
  }

  // ---- Objects ----

  selectObject(index: number): void {
    this.showObject(index);
    this.stopPickingIfSelectionChanged();
  }

  /** Saves the changes that were made to `objectDetails`. */
  saveObject(): void {
    if (this.isReadOnly.get() || !this.palette.objects[this.objectIndex])
      return;
    this.palette.objects[this.objectIndex] = this.objectDetails.toDesc();
    this.savePalette(this.palette, this.objectIndex);
  }

  duplicateObject(): void {
    const { objects } = this.palette;
    const object = objects[this.objectIndex];
    if (this.isReadOnly.get() || !object)
      return;
    objects.push(object);
    this.savePalette(this.palette, objects.length - 1);
  }

  deleteObject(): void {
    const target = this.selectedPaletteRef();
    const index = this.objectIndex;
    const object = this.palette.objects[index];
    if (this.isReadOnly.get() || !object)
      return;
    showConfirm(`Delete object "${identifierHelper(object.identifier)}"?`, () => {
      const palette = this.findEditablePalette(target);
      // The object may have been swapped for another one while the dialog was open
      if (!palette || palette.objects[index]?.identifier !== object.identifier)
        return;
      stopEyedropper(); // It may be targeting an index that is about to shift
      palette.objects.splice(index, 1);
      this.savePalette(palette, Math.min(index, palette.objects.length - 1));
    });
  }

  // ---- Eyedropper ----

  /** Starts or stops picking an object to add. */
  togglePickNew(): void {
    const target = this.selectedPaletteRef();
    this.togglePicking(this.isPickingNew, picked => {
      const palette = this.findEditablePalette(target);
      if (!palette)
        return;
      palette.objects.push(picked);
      this.savePalette(palette, palette.objects.length - 1);
    });
  }

  /** Starts or stops picking an object to replace the selected one. */
  togglePickReplacement(): void {
    const target = this.selectedPaletteRef();
    const index = this.objectIndex;
    this.togglePicking(this.isPickingReplacement, picked => {
      const palette = this.findEditablePalette(target);
      const object = palette?.objects[index];
      if (!palette || !object)
        return;
      palette.objects[index] = new SceneryDesc(picked.identifier, object.weight, {
        primaryColour: picked.primaryColour,
        secondaryColour: picked.secondaryColour,
        tertiaryColour: picked.tertiaryColour,
        verticalOffset: object.verticalOffset
      });
      this.savePalette(palette, index);
    });
  }

  private togglePicking(isPicking: WritableStore<boolean>, onPick: (picked: SceneryDesc) => void): void {
    if (isPicking.get()) {
      stopEyedropper();
      return;
    }

    this.beforePicking();
    // This also stops the other eyedropper button, so only change the state afterwards
    startEyedropper(onPick, () => {
      isPicking.set(false);
      this.refreshHint();
    });
    isPicking.set(true);
    this.pickerSelection = this.describeSelection();
    this.refreshHint();
  }

  private stopPickingIfSelectionChanged(): void {
    if (this.pickerSelection !== this.describeSelection())
      stopEyedropper();
  }

  private describeSelection(): string {
    return JSON.stringify([this.palette.name, this.palette.type, this.objectIndex]);
  }

  // ---- Showing and saving ----

  /** Updates everything that depends on which objects are loaded in the park. */
  refreshObjects(): void {
    const loaded = loadedScenery();
    this.objectRows.set(this.palette.objects.map(desc => {
      const object = loaded.get(desc.identifier);
      return [
        object?.name ?? `{RED}${identifierHelper(desc.identifier)} (missing)`,
        desc.verticalOffset.toString(),
        desc.weight.toString(),
        object ? this.objectDetails.describeColours(desc, object) : ""
      ];
    }));
    this.highlightObject();
    this.refreshHint();
  }

  /** Stops anything that could still make changes later. */
  cancelPendingActions(): void {
    stopEyedropper();
    closeConfirm();
  }

  private showPalette(palette: Palette | undefined, objectIndex: number = 0): void {
    this.palette = palette ?? noPalette;
    this.hasNoPalette.set(!palette);
    this.isReadOnly.set(!palette || palette.type === PaletteType.BuiltIn);
    this.showObject(objectIndex);
    this.refreshObjects();
  }

  private showObject(index: number): void {
    const object = this.palette.objects[index];
    this.objectIndex = object ? index : -1;
    this.objectDetails.show(object, this.isReadOnly.get());
    this.highlightObject();
  }

  // The game keeps highlighting the same row when the list changes, so set it again each time
  private highlightObject(): void {
    this.selectedObjectCell.set(this.objectIndex >= 0 ? { row: this.objectIndex, column: 0 } : null);
  }

  private refreshPaletteRows(): void {
    this.paletteRows.set(this.model.getPalettes().map(p => [p.name, PaletteType[p.type]]));
  }

  private refreshHint(): void {
    if (this.isPickingNew.get()) {
      this.hint.set("Click a small scenery object to add a new item.");
    } else if (this.isPickingReplacement.get()) {
      this.hint.set("Click a small scenery object to replace this item.");
    } else if (!this.isReadOnly.get() && this.palette.objects.length === 0) {
      this.hint.set("No objects yet. Use eyedropper to add scenery.");
    } else {
      this.hint.set(describeMissing(this.palette));
    }
  }

  private newPalette(name: string, objects: SceneryDesc[]): Palette {
    return new Palette(PaletteFactory.uniqueName(name), objects.slice(), PaletteType.Custom);
  }

  /** Saves a palette and selects it, along with one of its objects. */
  private savePalette(palette: Palette, objectIndex: number = 0): void {
    this.model.requestSelection({ name: palette.name, type: palette.type });
    PaletteStorage.storePalette(palette);
    // The selected index may be unchanged, in which case its subscribers aren't notified
    this.showPalette(this.model.getSelectedPalette(), objectIndex);
    this.stopPickingIfSelectionChanged();
  }

  private selectedPaletteRef(): PaletteRef {
    const { name, type } = this.palette;
    return { name, type };
  }

  // Actions that finish later (eyedropper, dialogs) must look up their target again, since the
  // selection may have changed and palettes are re-created whenever storage changes.
  private findEditablePalette(ref: PaletteRef): Palette | undefined {
    if (ref.type === PaletteType.BuiltIn)
      return undefined;
    return this.model.getPalettes().find(p => p.name === ref.name && p.type === ref.type);
  }
}
