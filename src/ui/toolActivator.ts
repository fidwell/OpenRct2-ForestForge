import { button, dropdown, store } from "openrct2-flexui";
import Palette from "../palettes/Palette";
import { PaletteFactory } from "../palettes/paletteFactory";
import { SelectionTool } from "../selectionTool";
import StorageService from "../services/storageService";
import { WindowTab } from "./windowTab";

export class ToolActivator extends WindowTab {
  private selectedPaletteIndex = 0;
  private activeTool: SelectionTool | undefined = undefined;
  private isActivated = false;
  private palettes: Palette[] = [];
  private readonly dropdownList = store<string[]>([]);
  private readonly buttonText = store<string>("Activate tool");

  constructor() {
    super();
    this.image = "scenery_trees";
    this.width = 200;
    this.height = 140;
    this.content = [
      dropdown({
        items: this.dropdownList,
        onChange: (index: number) => {
          this.selectedPaletteIndex = index;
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
          const palette = this.palettes[this.selectedPaletteIndex];
          if (palette) {
            this.activeTool?.apply(palette);
          }
          this.buttonText.set("Activate tool");
          this.isActivated = false;
          this.activeTool = undefined;
        }
      })
    ];
    this.loadPaletteList();
    StorageService.subscribe(() => this.loadPaletteList());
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

  private loadPaletteList(): void {
    this.palettes = PaletteFactory.palettes();
    this.dropdownList.set(this.palettes.map(p => p.name));
    if (this.selectedPaletteIndex >= this.palettes.length) {
      this.selectedPaletteIndex = Math.max(0, this.palettes.length - 1);
    }
  }
}
