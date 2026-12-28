import { button, dropdown, horizontal, label, spinner, store } from "openrct2-flexui";
import { clamp } from "../helpers/mathUtilities";
import { BrushMode, SelectionTool } from "../selectionTool";
import { FillSettings } from "../services/fillSettings";
import { describeMissing } from "../services/loadedScenery";
import { PaletteSelectionModel } from "./paletteSelection";
import { WindowTab } from "./windowTab";

export class ToolActivator extends WindowTab {
  private activeTool: SelectionTool | undefined = undefined;
  private isActivated = false;
  private readonly buttonText = store<string>("Activate tool");
  private readonly brushSize = store<number>(1);
  private readonly density = store<number>(10);
  private readonly brushMode = store<BrushMode>("add");
  private readonly addModePressed = store<boolean>(true);
  private readonly removeModePressed = store<boolean>(false);
  private readonly missingObjects = store<string>("");
  private readonly model: PaletteSelectionModel;

  constructor(model: PaletteSelectionModel) {
    super();
    this.model = model;
    this.image = "scenery_trees";
    this.width = 220;
    this.height = 208;
    this.content = [
      dropdown({
        items: this.model.names,
        selectedIndex: this.model.selectedIndex,
        onChange: (index: number) => {
          this.model.selectIndex(index);
        }
      }),
      label({
        text: this.missingObjects,
        tooltip: "These objects are skipped. The palette tab shows which ones."
      }),
      horizontal({
        content: [
          label({ text: "Brush size" }),
          spinner({
            value: this.brushSize,
            minimum: 1,
            maximum: 25,
            step: 1,
            onChange: (value: number) => {
              this.brushSize.set(clamp(Math.floor(value), 1, 25));
              this.activeTool?.refreshPreview();
            }
          })
        ]
      }),
      horizontal({
        content: [
          label({ text: "Density" }),
          spinner({
            value: this.density,
            minimum: 1,
            maximum: 10,
            step: 1,
            onChange: (value: number) => {
              this.density.set(clamp(Math.floor(value), 1, 10));
            }
          })
        ]
      }),
      horizontal({
        content: [
          label({ text: "Mode" }),
          button({
            height: 18,
            text: "Add",
            isPressed: this.addModePressed,
            onClick: () => this.setBrushMode("add")
          }),
          button({
            height: 18,
            text: "Remove",
            isPressed: this.removeModePressed,
            onClick: () => this.setBrushMode("remove")
          })
        ]
      }),
      button({
        text: this.buttonText,
        height: "28px",
        onClick: () => {
          if (this.isActivated) {
            this.cancelActiveTool();
          } else {
            this.activeTool = new SelectionTool("forestForge", "tree_down", () => this.brushSize.get(), () => this.brushMode.get());
            this.activeTool.onCancel = () => this.cancel();
            this.activeTool.activate();
            this.buttonText.set("Cancel");
            this.isActivated = true;
          }
        }
      }),
      button({
        text: "Apply",
        height: "28px",
        onClick: () => {
          const palette = this.model.getSelectedPalette();
          if (!palette) {
            ui.showError("ForestForge", "Choose a palette first.");
            return;
          }
          if (!this.activeTool) {
            ui.showError("ForestForge", "Activate the tool and select some tiles first.");
            return;
          }
          this.refreshMissingObjects();
          // If this succeeds, the tool cancels itself, which resets the button
          this.activeTool.apply(new FillSettings(palette, this.density.get()));
        }
      })
    ];

    this.model.selectedIndex.subscribe(() => this.refreshMissingObjects());
  }

  protected override onOpen(): void {
    this.refreshMissingObjects();
  }

  private refreshMissingObjects(): void {
    this.missingObjects.set(describeMissing(this.model.getSelectedPalette()));
  }

  private setBrushMode(mode: BrushMode): void {
    this.brushMode.set(mode);
    this.addModePressed.set(mode === "add");
    this.removeModePressed.set(mode === "remove");
    this.activeTool?.refreshPreview();
  }

  public cancelActiveTool(): void {
    if (this.activeTool) {
      this.activeTool.cancel();
      this.activeTool = undefined;
    } else if (this.isActivated) {
      this.cancel();
    }
  }

  private cancel(): void {
    this.isActivated = false;
    this.activeTool = undefined;
    this.buttonText.set("Activate tool");
  }
}
