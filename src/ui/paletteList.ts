import { button, Colour, colourPicker, groupbox, horizontal, label, listview, spinner, store, vertical } from "openrct2-flexui";
import identifierHelper from "../helpers/identifierHelper";
import { MapUtilities } from "../helpers/mapUtilities";
import Palette from "../palettes/Palette";
import { PaletteFactory } from "../palettes/paletteFactory";
import { PaletteType } from "../palettes/PaletteType";
import SceneryDesc from "../palettes/sceneryDesc";
import StorageService from "../services/storageService";
import showRenamer from "./renamer";
import { WindowTab } from "./windowTab";

export class PaletteList extends WindowTab {
  // todo: make this a store, so the listview can update
  private palettes: Palette[] = [];
  private paletteListView = store<ListViewItem[]>([]);
  private buttonSize = 24;
  private readonly beforePicker: () => void;

  private selectedPalette = store<Palette>(new Palette("", []));
  private noPaletteSelected = store<boolean>(true);
  private selectedPaletteIsBuiltIn = store<boolean>(true);
  private paletteObjects = store<string[][]>([]);

  private entryDisabled = store<boolean>(true);
  private selectedObjectIndex = 0;
  private selectedObjectIdentifier = store<string>("");
  private selectedObjectWeight = store<number>(0);
  private selectedObjectVoffset = store<number>(0);
  private selectedObjectColour = store<Colour>(0);

  constructor(beforePicker: () => void = () => {}) {
    super();
    this.beforePicker = beforePicker;
    this.refreshPaletteList();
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
            const p = this.selectedPalette.get()
            const oldName = p.name;
            showRenamer(oldName, (name: string) => {
              StorageService.removePalette(oldName);
              const newPalette = new Palette(PaletteFactory.uniqueName(name), this.cloneObjects(p.objects), PaletteType.Custom);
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
            const copy = new Palette(PaletteFactory.uniqueName(`${source.name} copy`), this.cloneObjects(source.objects), PaletteType.Custom);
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
            StorageService.removePalette(this.selectedPalette.get().name);
            this.refreshPaletteList();
            this.selectPaletteByIndex(-1);
          }
        })
      ]),
      listview({
        columns: ["Name", "Type"],
        items: this.paletteListView,
        canSelect: true,
        isStriped: true,
        onClick: (index, _) => {
          this.selectPaletteByIndex(index);
        }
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
            onClick: () => {
              this.beforePicker();
              this.usePickerTool((identifier: string) => {
                const palette = this.selectedPalette.get();
                const object = new SceneryDesc(identifier, 1);
                palette.objects.push(object);
                this.savePalette(palette);
              })
            }
          }),
          listview({
            columns: [{
              header: "#",
              width: 0
            }, {
              header: "Identifier",
              width: 80,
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
            isStriped: true,
            onClick: (indexStr: number, _) => {
              if (this.selectedPaletteIsBuiltIn.get())
                return;

              const index = Number(this.paletteObjects.get()[indexStr][0]);
              this.selectObjectByIndex(index);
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
                    onClick: () => {
                      this.beforePicker();
              this.usePickerTool((identifier: string) => {
                        this.selectedObjectIdentifier.set(identifier);
                        this.saveObject();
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
                      palette.objects.push(new SceneryDesc(object.identifier, object.weight, object.primaryColour, object.verticalOffset));
                      this.savePalette(palette);
                    }
                  }),
                  button({
                    image: "demolish",
                    width: this.buttonSize,
                    height: this.buttonSize,
                    tooltip: "Delete selected object",
                    disabled: this.entryDisabled,
                    onClick: () => {
                      const palette = this.selectedPalette.get();
                      palette.objects.splice(this.selectedObjectIndex, 1);
                      this.savePalette(palette);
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
                content: [
                  label({
                    text: "Colour",
                    disabled: this.entryDisabled
                  }),
                  colourPicker({
                    colour: this.selectedObjectColour,
                    disabled: this.entryDisabled,
                    onChange: (colour: Colour) => {
                      this.selectedObjectColour.set(colour);
                      this.saveObject();
                    }
                  })
                ]
              })
            ]
          })
        ]
      })
    ];

    this.selectedPalette.subscribe((b) => {
      const objectArray = b.objects.map((o: SceneryDesc, i: number) => [
        i.toString(),
        identifierHelper(o.identifier),
        o.verticalOffset?.toString() ?? "",
        o.weight.toString(),
        o.primaryColour !== undefined ? Colour[o.primaryColour] : ""
      ]);
      this.paletteObjects.set(objectArray);
    });
  }

  private clearObjectList() {
    this.paletteObjects.set([]);
    this.clearObjectDetails();
  }

  private clearObjectDetails() {
    this.entryDisabled.set(true);
    this.selectedObjectIdentifier.set("");
    this.selectedObjectWeight.set(0);
    this.selectedObjectVoffset.set(0);
    this.selectedObjectColour.set(Colour.Invisible);
  }

  private refreshPaletteList() {
    this.palettes = PaletteFactory.palettes();
    this.paletteListView.set(this.palettes.map(p => [
      p.name,
      PaletteType[p.type]
    ]));
  }

  private savePalette(selectedPalette: Palette, preferredObjectIndex: number = -1) {
    StorageService.storePalette(selectedPalette);
    this.refreshPaletteList();
    const index = this.palettes.findIndex(p => p.name === selectedPalette.name && p.type === selectedPalette.type);
    this.selectPaletteByIndex(index, preferredObjectIndex);
  }

  private selectPaletteByIndex(index: number, preferredObjectIndex: number = -1): void {
    if (index < 0 || index >= this.palettes.length) {
      this.noPaletteSelected.set(true);
      this.selectedPaletteIsBuiltIn.set(true);
      this.clearObjectList();
      this.selectedPalette.set(new Palette("", []));
      return;
    }

    const palette = this.palettes[index];
    this.noPaletteSelected.set(false);
    this.selectedPaletteIsBuiltIn.set(palette.type === PaletteType.BuiltIn);
    this.clearObjectDetails();
    this.selectedPalette.set(new Palette("", [])); // force list refresh
    this.selectedPalette.set(palette);

    if (preferredObjectIndex >= 0 && preferredObjectIndex < palette.objects.length) {
      this.selectObjectByIndex(preferredObjectIndex, palette);
    }
  }

  private selectObjectByIndex(index: number, palette: Palette = this.selectedPalette.get()): void {
    const object = palette.objects[index];
    if (!object)
      return;

    this.entryDisabled.set(false);
    this.selectedObjectIndex = index;
    this.selectedObjectIdentifier.set(object.identifier);
    this.selectedObjectWeight.set(object.weight);
    this.selectedObjectVoffset.set(object.verticalOffset ?? 0);
    this.selectedObjectColour.set(object.primaryColour ?? Colour.Invisible);
  }

  private saveObject() {
    const selectedPalette = this.selectedPalette.get();
    if (this.selectedObjectIndex < 0 || this.selectedObjectIndex >= selectedPalette.objects.length)
      return;

    selectedPalette.objects[this.selectedObjectIndex] = new SceneryDesc(
      this.selectedObjectIdentifier?.get(),
      this.selectedObjectWeight?.get(),
      this.selectedObjectColour?.get(),
      this.selectedObjectVoffset?.get());
    this.savePalette(selectedPalette, this.selectedObjectIndex);
  }

  private cloneObjects(objects: SceneryDesc[]): SceneryDesc[] {
    return objects.map(o => new SceneryDesc(o.identifier, o.weight, o.primaryColour, o.verticalOffset));
  }

  private usePickerTool(callback: (identifier: string) => any) {
    ui.activateTool(<ToolDesc>{
      id: "forest-forge-picker",
      cursor: "cross_hair",
      onDown: (e) => {
        if (!e.mapCoords || e.tileElementIndex === undefined)
          return;

        const tileHere = MapUtilities.toTileCoords(e.mapCoords);
        const tile = map.getTile(tileHere.x, tileHere.y);
        const element = tile.elements[e.tileElementIndex];
        if (!element || element.type !== "small_scenery")
          return;

        const scenery = element as SmallSceneryElement;
        const asObject = objectManager.getObject("small_scenery", scenery.object);
        if (!asObject)
          return;

        callback(asObject.identifier);
        ui.tool?.cancel();
      },
    });
  }
}
