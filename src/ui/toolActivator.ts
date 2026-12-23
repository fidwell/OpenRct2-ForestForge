import { button, dropdown } from "openrct2-flexui";
import { SelectionTool } from "../selectionTool";
import { PaletteSelectionModel } from "./paletteSelection";
import { WindowTab } from "./windowTab";
import { store } from "openrct2-flexui";

export class ToolActivator extends WindowTab {
  private activeTool: SelectionTool | undefined = undefined;
  private isActivated = false;
  private readonly buttonText = store<string>("Activate tool");
  private readonly model: PaletteSelectionModel;

  constructor(model: PaletteSelectionModel) {
    super();
    this.model = model;
    this.image = "scenery_trees";
    this.width = 200;
    this.height = 140;
    this.content = [
      dropdown({
        items: this.model.names,
        selectedIndex: this.model.selectedIndex,
        onChange: (index: number) => {
          this.model.selectIndex(index);
        }
      }),
      button({
        text: this.buttonText,
        height: "28px",
        onClick: () => {
          if (this.isActivated) {
            this.cancelActiveTool();
          } else {
            this.activeTool = new SelectionTool("forestForge", "tree_down");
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
          if (palette) {
            this.activeTool?.apply(palette);
          }
          this.buttonText.set("Activate tool");
          this.isActivated = false;
          this.activeTool = undefined;
        }
      })
    ];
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
