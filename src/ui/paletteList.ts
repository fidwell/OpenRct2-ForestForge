import { button, Colour, colourPicker, groupbox, horizontal, label, listview, spinner, store, vertical, WritableStore } from "openrct2-flexui";
import identifierHelper from "../helpers/identifierHelper";
import { MapUtilities } from "../helpers/mapUtilities";
import { hasPrimaryColour, hasSecondaryColour, hasTertiaryColour } from "../helpers/sceneryColours";
import Palette from "../palettes/Palette";
import { PaletteFactory } from "../palettes/paletteFactory";
import { PaletteType } from "../palettes/PaletteType";
import SceneryDesc from "../palettes/sceneryDesc";
import { describeMissing, loadedScenery } from "../services/loadedScenery";
import StorageService from "../services/storageService";
import showConfirm, { closeConfirm } from "./confirm";
import { PaletteRef, PaletteSelectionModel } from "./paletteSelection";
import showRenamer from "./renamer";
import { WindowTab } from "./windowTab";

const pickerToolId = "forest-forge-picker";

/** One of the colours of an object, and its picker. */
class ColourSlot {
  readonly colour = store<Colour>(Colour.Black);
  readonly visibility = store<"visible" | "none">("none");

  constructor(
    readonly key: "primaryColour" | "secondaryColour" | "tertiaryColour",
    readonly tooltip: string,
    readonly isUsedBy: (object: SmallSceneryObject) => boolean) {
  }
}

export class PaletteList extends WindowTab {
  private readonly model: PaletteSelectionModel;
  private readonly paletteListView = store<ListViewItem[]>([]);
  private readonly buttonSize = 24;
  private readonly beforePicker: () => void;

  private readonly selectedPalette = store<Palette>(new Palette("", []));
  private readonly noPaletteSelected = store<boolean>(true);
  private readonly selectedPaletteIsBuiltIn = store<boolean>(true);
  private readonly paletteObjects = store<string[][]>([]);
  private readonly paletteObjectsHint = store<string>("");
  private readonly selectedObjectCell = store<RowColumn | null>(null);

  private readonly isPickingNew = store<boolean>(false);
  private readonly isPickingReplacement = store<boolean>(false);
  private pickerSelection = ""; // What was selected when the eyedropper was started

  private readonly entryDisabled = store<boolean>(true);
  private selectedObjectIndex = -1;
  private readonly selectedObjectIdentifier = store<string>("");
  private readonly selectedObjectWeight = store<number>(0);
  private readonly selectedObjectVoffset = store<number>(0);
  private readonly primaryColour = new ColourSlot("primaryColour", "Primary colour", hasPrimaryColour);
  private readonly secondaryColour = new ColourSlot("secondaryColour", "Secondary colour", hasSecondaryColour);
  private readonly tertiaryColour = new ColourSlot("tertiaryColour", "Tertiary colour", hasTertiaryColour);
  private readonly colourSlots = [this.primaryColour, this.secondaryColour, this.tertiaryColour];
  private readonly colourRowVisibility = store<"visible" | "none">("none");

  constructor(model: PaletteSelectionModel, beforePicker: () => void = () => { }) {
    super();
    this.model = model;
    this.beforePicker = beforePicker;
    this.image = {
      frameBase: 5277,
      frameCount: 7,
      frameDuration: 4,
    } as ImageAnimation;
    this.width = 350;
    this.height = 480;
    this.content = [
      horizontal([
        button({
          image: "small_scenery",
          width: this.buttonSize,
          height: this.buttonSize,
          tooltip: "Create new palette",
          onClick: () => {
            showRenamer("", (name: string) => {
              const newPalette = new Palette(PaletteFactory.uniqueName(name), [], PaletteType.Custom);
              this.model.requestSelection({ name: newPalette.name, type: newPalette.type });
              this.savePalette(newPalette);
            });
          }
        }),
        button({
          image: "rename",
          width: this.buttonSize,
          height: this.buttonSize,
          tooltip: "Rename selected palette",
          disabled: this.selectedPaletteIsBuiltIn,
          onClick: () => {
            const target = this.selectedPaletteRef();
            showRenamer(target.name, (name: string) => {
              const palette = this.findEditablePalette(target);
              if (!palette)
                return;
              this.cancelPicker();
              StorageService.removePalette(target.name);
              const newPalette = new Palette(PaletteFactory.uniqueName(name), palette.objects.slice(), PaletteType.Custom);
              this.model.requestSelection({ name: newPalette.name, type: newPalette.type });
              this.savePalette(newPalette);
            });
          }
        }),
        button({
          image: "copy",
          width: this.buttonSize,
          height: this.buttonSize,
          tooltip: "Copy selected palette",
          disabled: this.noPaletteSelected,
          onClick: () => {
            const source = this.selectedPalette.get();
            const copy = new Palette(PaletteFactory.uniqueName(`${source.name} copy`), source.objects.slice(), PaletteType.Custom);
            this.model.requestSelection({ name: copy.name, type: copy.type });
            this.savePalette(copy);
          }
        }),
        button({
          image: "demolish",
          width: this.buttonSize,
          height: this.buttonSize,
          tooltip: "Delete selected palette",
          disabled: this.selectedPaletteIsBuiltIn,
          onClick: () => {
            const target = this.selectedPaletteRef();
            showConfirm(`Delete palette "${target.name}"?`, () => {
              const palette = this.findEditablePalette(target);
              if (!palette)
                return;
              const index = this.model.selectedIndex.get();
              const wasSelected = this.model.getSelectedPalette() === palette;
              this.cancelPicker();
              StorageService.removePalette(target.name);
              if (wasSelected) {
                this.model.selectIndex(Math.min(index, this.model.getPalettes().length - 1));
                // The index may be unchanged, in which case its subscribers aren't notified
                this.showPaletteAtIndex(this.model.selectedIndex.get());
              }
            });
          }
        })
      ]),
      listview({
        columns: ["Name", "Type"],
        items: this.paletteListView,
        canSelect: true,
        isStriped: true,
        selectedCell: this.model.selectedCell,
        onClick: (index, _) => {
          this.model.selectIndex(index);
        }
      }),
      label({
        text: this.paletteObjectsHint
      }),
      groupbox({
        text: "Edit palette",
        disabled: this.selectedPaletteIsBuiltIn,
        content: [
          button({
            image: "eyedropper",
            width: this.buttonSize,
            height: this.buttonSize,
            tooltip: "Add a new object by selecting from the map",
            disabled: this.noPaletteSelected,
            isPressed: this.isPickingNew,
            onClick: () => {
              const target = this.selectedPaletteRef();
              this.togglePicker(this.isPickingNew, picked => {
                const palette = this.findEditablePalette(target);
                if (!palette)
                  return;
                palette.objects.push(picked);
                this.savePalette(palette, palette.objects.length - 1);
              })
            }
          }),
          listview({
            columns: [{
              header: "Name",
              width: 140,
              canSort: true
            }, {
              header: "V-offset",
              width: 60
            }, {
              header: "Weight",
              width: 40,
              canSort: true
            }, {
              header: "Colour",
              width: 25
            }],
            items: this.paletteObjects,
            disabled: this.selectedPaletteIsBuiltIn,
            canSelect: true,
            selectedCell: this.selectedObjectCell,
            isStriped: true,
            onClick: (index: number, _) => {
              // This is the object's own index, even when the list is sorted
              if (!this.selectedPaletteIsBuiltIn.get()) {
                this.selectObjectByIndex(index);
                this.cancelPickerIfSelectionChanged();
              }
            }
          })
        ]
      }),
      groupbox({
        text: this.selectedObjectIdentifier,
        disabled: this.entryDisabled,
        content: [
          vertical({
            content: [
              horizontal({
                content: [
                  button({
                    image: "eyedropper",
                    width: this.buttonSize,
                    height: this.buttonSize,
                    tooltip: "Change this object by selecting from the map",
                    disabled: this.entryDisabled,
                    isPressed: this.isPickingReplacement,
                    onClick: () => {
                      const target = this.selectedPaletteRef();
                      const index = this.selectedObjectIndex;
                      this.togglePicker(this.isPickingReplacement, picked => {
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
                      })
                    }
                  }),
                  button({
                    image: "copy",
                    width: this.buttonSize,
                    height: this.buttonSize,
                    tooltip: "Duplicate selected object",
                    disabled: this.entryDisabled,
                    onClick: () => {
                      const palette = this.selectedPalette.get();
                      const object = palette.objects[this.selectedObjectIndex];
                      if (!object)
                        return;
                      palette.objects.push(object);
                      this.savePalette(palette, palette.objects.length - 1);
                    }
                  }),
                  button({
                    image: "demolish",
                    width: this.buttonSize,
                    height: this.buttonSize,
                    tooltip: "Delete selected object",
                    disabled: this.entryDisabled,
                    onClick: () => {
                      const target = this.selectedPaletteRef();
                      const index = this.selectedObjectIndex;
                      const object = this.selectedPalette.get().objects[index];
                      if (!object)
                        return;
                      const label = identifierHelper(object.identifier);
                      showConfirm(`Delete object "${label}"?`, () => {
                        const palette = this.findEditablePalette(target);
                        // The object may have been swapped for another one while the dialog was open
                        if (!palette || palette.objects[index]?.identifier !== object.identifier)
                          return;
                        this.cancelPicker(); // It may be targeting an index that is about to shift
                        palette.objects.splice(index, 1);
                        this.savePalette(palette, Math.min(index, palette.objects.length - 1));
                      });
                    }
                  })
                ]
              }),
              horizontal({
                content: [
                  label({
                    text: "Weight",
                    disabled: this.entryDisabled
                  }),
                  spinner({
                    tooltip: "Relative frequency this object will appear",
                    minimum: 1,
                    maximum: 9,
                    value: this.selectedObjectWeight,
                    disabled: this.entryDisabled,
                    onChange: (weight: number) => {
                      this.selectedObjectWeight.set(weight);
                      this.saveObject();
                    }
                  })
                ]
              }),
              horizontal({
                content: [
                  label({
                    text: "Vertical offset",
                    disabled: this.entryDisabled
                  }),
                  spinner({
                    tooltip: "The number of units to bury this object in the ground (higher = deeper)",
                    minimum: 0,
                    maximum: 9,
                    value: this.selectedObjectVoffset,
                    disabled: this.entryDisabled,
                    onChange: (vOffset: number) => {
                      this.selectedObjectVoffset.set(vOffset);
                      this.saveObject();
                    }
                  })
                ]
              }),
              horizontal({
                visibility: this.colourRowVisibility,
                content: [
                  label({
                    text: "Colour",
                    disabled: this.entryDisabled
                  }),
                  ...this.colourSlots.map(slot => colourPicker({
                    tooltip: slot.tooltip,
                    visibility: slot.visibility,
                    colour: slot.colour,
                    disabled: this.entryDisabled,
                    onChange: (colour: Colour) => {
                      slot.colour.set(colour);
                      this.saveObject();
                    }
                  }))
                ]
              })
            ]
          })
        ]
      })
    ];

    this.model.names.subscribe(() => this.refreshPaletteList());

    this.model.selectedIndex.subscribe((index) => {
      this.showPaletteAtIndex(index);
      this.cancelPickerIfSelectionChanged();
    });

    this.selectedPalette.subscribe((b) => this.refreshObjectList(b));

    this.refreshPaletteList();
    this.showPaletteAtIndex(this.model.selectedIndex.get());
  }

  public cancelPendingActions(): void {
    this.cancelPicker();
    closeConfirm();
  }

  protected override onOpen(): void {
    // Objects may have been loaded or unloaded since the list was last shown
    this.refreshObjectList(this.selectedPalette.get());
  }

  private refreshObjectList(palette: Palette): void {
    const loaded = loadedScenery();
    this.paletteObjects.set(palette.objects.map((o: SceneryDesc) => {
      const sceneryObject = loaded.get(o.identifier);
      const colours = this.colourSlots
        .filter(slot => sceneryObject && slot.isUsedBy(sceneryObject))
        .map(slot => Colour[o[slot.key]]);
      return [
        sceneryObject?.name ?? `{RED}${identifierHelper(o.identifier)} (missing)`,
        o.verticalOffset.toString(),
        o.weight.toString(),
        colours.join(", ")
      ];
    }));
    this.showSelectedRow();
    this.updatePaletteHint(palette);
  }

  private showPaletteAtIndex(index: number): void {
    const palette = index >= 0 ? this.model.getPalettes()[index] : undefined;
    if (!palette) {
      this.noPaletteSelected.set(true);
      this.selectedPaletteIsBuiltIn.set(true);
      this.clearObjectList();
      this.selectedPalette.set(new Palette("", []));
      return;
    }

    this.noPaletteSelected.set(false);
    this.selectedPaletteIsBuiltIn.set(palette.type === PaletteType.BuiltIn);
    this.clearObjectDetails();
    this.selectedPalette.set(new Palette("", [])); // force list refresh
    this.selectedPalette.set(palette);
    if (palette.type !== PaletteType.BuiltIn && palette.objects.length > 0) {
      this.selectObjectByIndex(0, palette);
    } else {
      this.updatePaletteHint(palette);
    }
  }

  private selectedPaletteRef(): PaletteRef {
    const { name, type } = this.selectedPalette.get();
    return { name, type };
  }

  // Actions that finish later (picker, dialogs) must look up their target again, since the
  // selection may have changed and palettes are re-created whenever storage changes.
  private findEditablePalette(ref: PaletteRef): Palette | undefined {
    if (ref.type === PaletteType.BuiltIn)
      return undefined;
    return this.model.getPalettes().find(p => p.name === ref.name && p.type === ref.type);
  }

  private clearObjectList() {
    this.paletteObjects.set([]);
    this.clearObjectDetails();
  }

  private clearObjectDetails() {
    this.selectedObjectIndex = -1;
    this.showSelectedRow();
    this.entryDisabled.set(true);
    this.selectedObjectIdentifier.set("");
    this.selectedObjectWeight.set(0);
    this.selectedObjectVoffset.set(0);
    this.showColours(undefined);
  }

  // The game keeps highlighting the same row when the list changes, so set it again each time
  private showSelectedRow(): void {
    this.selectedObjectCell.set(this.selectedObjectIndex >= 0 ? { row: this.selectedObjectIndex, column: 0 } : null);
  }

  private updatePaletteHint(palette: Palette = this.selectedPalette.get()): void {
    if (this.isPickingNew.get()) {
      this.paletteObjectsHint.set("Click a small scenery object to add a new item.");
      return;
    }
    if (this.isPickingReplacement.get()) {
      this.paletteObjectsHint.set("Click a small scenery object to replace this item.");
      return;
    }
    const isEditable = !this.noPaletteSelected.get() && !this.selectedPaletteIsBuiltIn.get();
    this.paletteObjectsHint.set(isEditable && palette.objects.length === 0
      ? "No objects yet. Use eyedropper to add scenery."
      : describeMissing(palette));
  }

  private refreshPaletteList() {
    this.paletteListView.set(this.model.getPalettes().map(p => [
      p.name,
      PaletteType[p.type]
    ]));
  }

  /** Shows a picker for each colour that the object uses. */
  private showColours(desc: SceneryDesc | undefined): void {
    const object = desc ? loadedScenery().get(desc.identifier) : undefined;
    for (const slot of this.colourSlots) {
      slot.colour.set(desc ? desc[slot.key] : Colour.Black);
      slot.visibility.set(object && slot.isUsedBy(object) ? "visible" : "none");
    }
    this.colourRowVisibility.set(this.colourSlots.some(slot => slot.visibility.get() === "visible") ? "visible" : "none");
  }

  private savePalette(selectedPalette: Palette, preferredObjectIndex: number = -1) {
    this.model.requestSelection({ name: selectedPalette.name, type: selectedPalette.type });
    StorageService.storePalette(selectedPalette);
    this.model.refresh({ name: selectedPalette.name, type: selectedPalette.type });

    // Refresh UI even when the selected index is unchanged
    const current = this.model.getSelectedPalette() ?? selectedPalette;
    this.noPaletteSelected.set(false);
    this.selectedPaletteIsBuiltIn.set(current.type === PaletteType.BuiltIn);
    this.clearObjectDetails();
    this.selectedPalette.set(new Palette("", [])); // force list refresh
    this.selectedPalette.set(current);

    const indexToSelect = preferredObjectIndex >= 0
      ? preferredObjectIndex
      : (current.type !== PaletteType.BuiltIn && current.objects.length > 0 ? 0 : -1);
    if (indexToSelect >= 0) {
      this.selectObjectByIndex(indexToSelect, current);
    } else {
      this.updatePaletteHint(current);
    }
    this.cancelPickerIfSelectionChanged();
  }

  private selectObjectByIndex(index: number, palette: Palette = this.selectedPalette.get()): void {
    const object = palette.objects[index];
    if (!object)
      return;

    this.entryDisabled.set(false);
    this.selectedObjectIndex = index;
    this.showSelectedRow();
    this.selectedObjectIdentifier.set(object.identifier);
    this.selectedObjectWeight.set(object.weight);
    this.selectedObjectVoffset.set(object.verticalOffset);
    this.showColours(object);
    this.updatePaletteHint(palette);
  }

  private saveObject() {
    const selectedPalette = this.selectedPalette.get();
    if (selectedPalette.type === PaletteType.BuiltIn)
      return;
    if (this.selectedObjectIndex < 0 || this.selectedObjectIndex >= selectedPalette.objects.length)
      return;

    selectedPalette.objects[this.selectedObjectIndex] = new SceneryDesc(
      this.selectedObjectIdentifier.get(),
      this.selectedObjectWeight.get(),
      {
        primaryColour: this.primaryColour.colour.get(),
        secondaryColour: this.secondaryColour.colour.get(),
        tertiaryColour: this.tertiaryColour.colour.get(),
        verticalOffset: this.selectedObjectVoffset.get()
      });
    this.savePalette(selectedPalette, this.selectedObjectIndex);
  }

  private cancelPicker(): void {
    if (ui.tool?.id === pickerToolId)
      ui.tool.cancel();
  }

  private describeSelection(): string {
    const { name, type } = this.selectedPalette.get();
    return JSON.stringify([name, type, this.selectedObjectIndex]);
  }

  private cancelPickerIfSelectionChanged(): void {
    if (this.pickerSelection !== this.describeSelection())
      this.cancelPicker();
  }

  /**
   * Starts or stops the eyedropper.
   * @param isPicking Whether the eyedropper was started from this button.
   */
  private togglePicker(isPicking: WritableStore<boolean>, callback: (picked: SceneryDesc) => void) {
    if (isPicking.get()) {
      this.cancelPicker();
      return;
    }

    this.beforePicker();
    this.cancelPicker();
    ui.activateTool({
      id: pickerToolId,
      cursor: "cross_hair",
      filter: ["scenery"], // Only small scenery
      onFinish: () => {
        isPicking.set(false);
        this.updatePaletteHint();
      },
      onDown: (e) => {
        const scenery = findSmallScenery(e);
        const asObject = scenery ? objectManager.getObject("small_scenery", scenery.object) : undefined;
        if (!scenery || !asObject) {
          ui.showError("ForestForge", "That isn't a small scenery object.");
          return;
        }

        callback(new SceneryDesc(asObject.identifier, 1, {
          primaryColour: hasPrimaryColour(asObject) ? scenery.primaryColour : undefined,
          secondaryColour: hasSecondaryColour(asObject) ? scenery.secondaryColour : undefined,
          tertiaryColour: hasTertiaryColour(asObject) ? scenery.tertiaryColour : undefined
        }));
        this.cancelPicker();
      }
    });
    isPicking.set(true);
    this.pickerSelection = this.describeSelection();
    this.updatePaletteHint();
  }
}

function findSmallScenery(args: ToolEventArgs): SmallSceneryElement | undefined {
  if (!args.mapCoords || args.tileElementIndex === undefined)
    return undefined;
  const { x, y } = MapUtilities.toTileCoords(args.mapCoords);
  const element = map.getTile(x, y).elements[args.tileElementIndex];
  return element?.type === "small_scenery" ? element : undefined;
}
