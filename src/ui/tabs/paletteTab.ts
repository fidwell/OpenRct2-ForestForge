import { button, Colour, colourPicker, compute, groupbox, horizontal, label, listview, spinner, Store, vertical } from "openrct2-flexui";
import SceneryDesc, { maxVerticalOffset, maxWeight } from "../../palettes/sceneryDesc";
import { PaletteEditor } from "../paletteEditor";
import { PaletteSelectionModel } from "../paletteSelection";
import { WindowTab } from "./windowTab";

const buttonSize = 24;
const detailsHeight = 99; // Fits every row, so the lists don't move when the colours are hidden

/** The layout of the palette tab. `PaletteEditor` does the work. */
export class PaletteTab extends WindowTab {
  private readonly editor: PaletteEditor;

  constructor(model: PaletteSelectionModel, beforePicking: () => void) {
    super();
    const editor = this.editor = new PaletteEditor(model, beforePicking);
    const details = editor.objectDetails;

    this.image = {
      frameBase: 5277,
      frameCount: 7,
      frameDuration: 4,
    } as ImageAnimation;
    this.width = 350;
    this.content = [
      label({
        text: compute(editor.isReadOnly, isReadOnly => isReadOnly
          ? "This palette is built in. Copy it to make changes."
          : "Choose a palette, then edit its objects below.")
      }),
      horizontal([
        iconButton("small_scenery", "Create new palette", () => editor.createPalette()),
        iconButton("rename", "Rename selected palette", () => editor.renamePalette(), editor.isReadOnly),
        iconButton("copy", "Copy selected palette", () => editor.copyPalette(), editor.hasNoPalette),
        iconButton("demolish", "Delete selected palette", () => editor.deletePalette(), editor.isReadOnly),
        iconButton("floppy_disk", "Export selected palette as text", () => editor.exportPalette(), editor.hasNoPalette),
        iconButton("paste", "Import a palette from text", () => editor.importPalette())
      ]),
      listview({
        columns: ["Name", "Type"],
        height: listHeight(9),
        items: editor.paletteRows,
        canSelect: true,
        isStriped: true,
        selectedCell: model.selectedCell,
        onClick: index => model.selectIndex(index)
      }),
      label({ text: editor.hint }),
      groupbox({
        text: "Edit palette",
        disabled: editor.isReadOnly,
        content: [
          iconButton("eyedropper", "Add a new object by selecting from the map",
            () => editor.togglePickNew(), editor.isReadOnly, editor.isPickingNew),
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
            height: listHeight(8),
            items: editor.objectRows,
            canSelect: true,
            selectedCell: editor.selectedObjectCell,
            isStriped: true,
            // This is the object's own index, even when the list is sorted
            onClick: index => editor.selectObject(index)
          })
        ]
      }),
      horizontal({
        height: detailsHeight,
        content: [
          groupbox({
            text: details.identifier,
            height: "1w",
            disabled: details.isDisabled,
            content: [
              vertical({
                content: [
                  horizontal({
                    content: [
                      iconButton("eyedropper", "Change this object by selecting from the map",
                        () => editor.togglePickReplacement(), details.isDisabled, editor.isPickingReplacement),
                      iconButton("copy", "Duplicate selected object", () => editor.duplicateObject(), details.isDisabled),
                      iconButton("demolish", "Delete selected object", () => editor.deleteObject(), details.isDisabled)
                    ]
                  }),
                  horizontal({
                    content: [
                      label({
                        text: "Weight",
                        disabled: details.isDisabled
                      }),
                      spinner({
                        tooltip: "Relative frequency this object will appear",
                        minimum: 1,
                        maximum: maxWeight,
                        value: details.weight,
                        disabled: details.isDisabled,
                        onChange: (weight: number) => {
                          details.weight.set(weight);
                          editor.saveObject();
                        }
                      })
                    ]
                  }),
                  horizontal({
                    content: [
                      label({
                        text: "Vertical offset",
                        disabled: details.isDisabled
                      }),
                      spinner({
                        tooltip: "The number of units to bury this object in the ground (higher = deeper)",
                        minimum: 0,
                        maximum: maxVerticalOffset,
                        value: details.verticalOffset,
                        disabled: details.isDisabled,
                        onChange: (verticalOffset: number) => {
                          details.verticalOffset.set(verticalOffset);
                          editor.saveObject();
                        }
                      })
                    ]
                  }),
                  horizontal({
                    visibility: details.colourRowVisibility,
                    content: [
                      label({
                        text: "Colour",
                        disabled: details.isDisabled
                      }),
                      ...details.colourSlots.map(slot => colourPicker({
                        tooltip: slot.tooltip,
                        visibility: slot.visibility,
                        colour: slot.colour,
                        disabled: details.isDisabled,
                        onChange: (colour: Colour) => {
                          slot.colour.set(colour);
                          editor.saveObject();
                        }
                      }))
                    ]
                  })
                ]
              })
            ]
          }),
          groupbox({
            text: "Preview",
            width: 80,
            content: [details.preview.widget()]
          })
        ]
      })
    ];
  }

  /** Saves and selects a new palette. */
  addPalette(name: string, objects: SceneryDesc[]): string {
    return this.editor.addPalette(name, objects);
  }

  cancelPendingActions(): void {
    this.editor.cancelPendingActions();
  }

  protected override onOpen(): void {
    // Objects may have been loaded or unloaded since the list was last shown
    this.editor.refreshObjects();
  }
}

/** The height of a list that shows this many rows without scrolling. */
function listHeight(rows: number): number {
  const rowHeight = 12;
  const headerHeight = 13;
  const borders = 2;
  return borders + headerHeight + rows * rowHeight;
}

function iconButton(image: IconName, tooltip: string, onClick: () => void, disabled?: Store<boolean>, isPressed?: Store<boolean>) {
  return button({ image, tooltip, onClick, disabled, isPressed, width: buttonSize, height: buttonSize });
}
