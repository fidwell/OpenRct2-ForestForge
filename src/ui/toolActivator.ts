import { button, dropdown, horizontal, label, spinner, store } from "openrct2-flexui";
import { BrushMode, BrushTool } from "../brushTool";
import { clamp } from "../helpers/mathUtilities";
import { SculptTool } from "../sculptTool";
import { SelectionTool } from "../selectionTool";
import { FillSettings } from "../services/fillSettings";
import { describeMissing } from "../services/loadedScenery";
import { maxBrushSize, maxDensity } from "../services/sculptAction";
import { PaletteSelectionModel } from "./paletteSelection";
import { WindowTab } from "./windowTab";

type ToolType = "fill" | "sculpt";

export class ToolActivator extends WindowTab {
  private activeTool: BrushTool | undefined = undefined;
  private readonly buttonText = store<string>("Activate tool");
  private readonly brushSize = store<number>(1);
  private readonly density = store<number>(10);
  private readonly toolType = store<ToolType>("fill");
  private readonly fillPressed = store<boolean>(true);
  private readonly sculptPressed = store<boolean>(false);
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
    this.height = 230;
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
          label({ text: "Tool" }),
          button({
            height: 18,
            text: "Fill",
            tooltip: "Select an area, then fill it all at once",
            isPressed: this.fillPressed,
            onClick: () => this.setToolType("fill")
          }),
          button({
            height: 18,
            text: "Sculpt",
            tooltip: "Grow or clear forest while you drag",
            isPressed: this.sculptPressed,
            onClick: () => this.setToolType("sculpt")
          })
        ]
      }),
      horizontal({
        content: [
          label({ text: "Brush size" }),
          spinner({
            value: this.brushSize,
            minimum: 1,
            maximum: maxBrushSize,
            step: 1,
            onChange: (value: number) => {
              this.brushSize.set(clamp(Math.floor(value), 1, maxBrushSize));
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
            maximum: maxDensity,
            step: 1,
            onChange: (value: number) => {
              this.density.set(clamp(Math.floor(value), 1, maxDensity));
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
          if (this.activeTool) {
            this.cancelActiveTool();
          } else {
            this.activateTool();
          }
        }
      }),
      button({
        text: "Apply",
        height: "28px",
        disabled: this.sculptPressed, // Sculpting applies while dragging
        onClick: () => {
          const palette = this.model.getSelectedPalette();
          if (!palette) {
            ui.showError("ForestForge", "Choose a palette first.");
            return;
          }
          if (!(this.activeTool instanceof SelectionTool)) {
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

  private setToolType(type: ToolType): void {
    if (this.toolType.get() === type)
      return;
    const wasActive = this.activeTool !== undefined;
    this.cancelActiveTool();
    this.toolType.set(type);
    this.fillPressed.set(type === "fill");
    this.sculptPressed.set(type === "sculpt");
    if (wasActive) {
      this.activateTool();
    }
  }

  private activateTool(): void {
    const getBrushSize = () => this.brushSize.get();
    const getBrushMode = () => this.brushMode.get();
    const tool = this.toolType.get() === "fill"
      ? new SelectionTool("forestForge", "tree_down", getBrushSize, getBrushMode)
      : new SculptTool("forestForgeSculpt", "tree_down", getBrushSize, getBrushMode,
        () => this.density.get(), () => this.model.getSelectedPalette());
    tool.onCancel = () => {
      this.activeTool = undefined;
      this.buttonText.set("Activate tool");
    };
    tool.activate();
    this.activeTool = tool;
    this.buttonText.set("Cancel");
  }

  public cancelActiveTool(): void {
    this.activeTool?.cancel();
  }
}
