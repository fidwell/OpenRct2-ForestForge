import { button, dropdown, store } from "openrct2-flexui";
import Palette from "../palettes/Palette";
import { PaletteFactory } from "../palettes/paletteFactory";
import { SelectionTool } from "../selectionTool";
import StorageService from "../services/storageService";
import { WindowTab } from "./windowTab";

let selectedPalette = 0;
let activeTool: SelectionTool | undefined = undefined;
let isActivated: boolean = false;

let palettes: Palette[] = [];
const dropdownList = store<string[]>([]);
const buttonText = store<string>("Activate tool");

export class ToolActivator extends WindowTab {
  constructor() {
    super();
    this.image = "scenery_trees";
    this.width = 200;
    this.height = 140;
    this.content = [
      dropdown({
        items: dropdownList,
        onChange: (index: number) => {
          selectedPalette = index;
        }
      }),
      button({
        text: buttonText,
        height: "28px",
        onClick: () => {
          if (isActivated) {
            this.cancelActiveTool();
          } else {
            activeTool = new SelectionTool("forestForge", "tree_down");
            activeTool.onCancel = this.cancel;
            activeTool.activate();
            buttonText.set("Cancel");
            isActivated = true;
          }
        }
      }),
      button({
        text: "Apply",
        height: "28px",
        onClick: () => {
          activeTool?.apply(palettes[selectedPalette]);
          buttonText.set("Activate tool");
          isActivated = false;
        }
      })
    ];
    loadPaletteList();
    StorageService.onChange = () => loadPaletteList();
  }

  public cancelActiveTool(): void {
    if (activeTool) {
      activeTool.cancel();
      activeTool = undefined;
    } else if (isActivated) {
      this.cancel();
    }
  }

  private cancel() {
    isActivated = false;
    activeTool = undefined;
    buttonText.set("Activate tool");
  }
}

function loadPaletteList() {
  palettes = PaletteFactory.palettes();
  dropdownList.set(palettes.map(p => p.name));
}
