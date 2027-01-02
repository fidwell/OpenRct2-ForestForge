import { button, compute, dropdown, horizontal, label, spinner, store } from "openrct2-flexui";
import { requestFill } from "../../actions/fillAction";
import { maxDensity } from "../../actions/sculptAction";
import { FillSettings } from "../../forest/fillSettings";
import { clamp } from "../../helpers/mathUtilities";
import { describeMissing } from "../../scenery/loadedScenery";
import { BrushTool } from "../../tools/brushTool";
import { SculptTool } from "../../tools/sculptTool";
import { SelectionTool } from "../../tools/selectionTool";
import { BrushControls } from "../brushControls";
import { PaletteSelectionModel } from "../paletteSelection";
import { loadSettings, saveSettings, ToolType } from "../settings";
import { WindowTab } from "./windowTab";

const introductions: Record<ToolType, string> = {
  fill: "Select an area, then click Apply.",
  sculpt: "Drag to grow or clear a forest."
};

export class ForestTab extends WindowTab {
  private activeTool: BrushTool | undefined = undefined;
  private readonly initialSettings = loadSettings();
  private readonly brush = new BrushControls(() => {
    this.activeTool?.refreshPreview();
    saveSettings({ brushSize: this.brush.getSize() });
  }, this.initialSettings.brushSize);
  private readonly buttonText = store<string>("Activate tool");
  private readonly density = store<number>(this.initialSettings.density);
  private readonly toolType = store<ToolType>(this.initialSettings.tool);
  private readonly fillPressed = compute(this.toolType, type => type === "fill");
  private readonly sculptPressed = compute(this.toolType, type => type === "sculpt");
  private readonly missingObjects = store<string>("");
  private readonly model: PaletteSelectionModel;

  constructor(model: PaletteSelectionModel) {
    super();
    this.model = model;
    this.image = "scenery_trees";
    this.content = [
      label({ text: compute(this.toolType, type => introductions[type]) }),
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
      this.brush.sizeRow(),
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
              saveSettings({ density: this.density.get() });
            }
          })
        ]
      }),
      this.brush.modeRow(),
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
          if (requestFill(this.activeTool.tiles, new FillSettings(palette, this.density.get()))) {
            this.cancelActiveTool();
          }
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

  private setToolType(type: ToolType): void {
    if (this.toolType.get() === type)
      return;
    const wasActive = this.activeTool !== undefined;
    this.cancelActiveTool();
    this.toolType.set(type);
    saveSettings({ tool: type });
    if (wasActive) {
      this.activateTool();
    }
  }

  private activateTool(): void {
    const { getSize, getMode } = this.brush;
    const tool = this.toolType.get() === "fill"
      ? new SelectionTool("forestForge", "tree_down", getSize, getMode)
      : new SculptTool("forestForgeSculpt", "tree_down", getSize, getMode,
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
