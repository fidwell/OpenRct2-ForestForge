import { button, label, store } from "openrct2-flexui";
import SceneryDesc from "../../palettes/sceneryDesc";
import { sampleScenery } from "../../scenery/scenerySampler";
import { SelectionTool } from "../../tools/selectionTool";
import { BrushControls } from "../brushControls";
import showRenamer from "../dialogs/renamer";
import { WindowTab } from "./windowTab";

const introduction = "Select scenery to make a palette from.";

/** Creates a palette from scenery that is already in the park. */
export class SampleTab extends WindowTab {
  private activeTool: SelectionTool | undefined = undefined;
  private readonly brush = new BrushControls(() => this.activeTool?.refreshPreview());
  private readonly buttonText = store<string>("Activate tool");
  private readonly status = store<string>(introduction);

  /**
   * @param addPalette Saves and selects a new palette, and returns its name.
   */
  constructor(private readonly addPalette: (name: string, objects: SceneryDesc[]) => string) {
    super();
    this.image = "search";
    this.content = [
      label({ text: this.status }),
      this.brush.sizeRow(),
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
        text: "Create palette",
        height: "28px",
        onClick: () => this.createPalette()
      })
    ];
  }

  cancelActiveTool(): void {
    this.activeTool?.cancel();
  }

  private activateTool(): void {
    const tool = new SelectionTool("forestForgeSample", "cross_hair", this.brush.getSize, this.brush.getMode);
    tool.onStrokeEnd = () => this.status.set(describe(tool.tiles));
    tool.onCancel = () => {
      this.activeTool = undefined;
      this.buttonText.set("Activate tool");
      this.status.set(introduction);
    };
    tool.activate();
    this.activeTool = tool;
    this.buttonText.set("Cancel");
    this.status.set(introduction); // It may still name the last palette
  }

  private createPalette(): void {
    const { objects } = sampleScenery(this.activeTool?.tiles ?? []);
    if (objects.length === 0) {
      ui.showError("ForestForge", this.activeTool
        ? "Select some small scenery first."
        : "Activate the tool and select some small scenery first.");
      return;
    }

    showRenamer("", name => {
      const addedName = this.addPalette(name, objects);
      this.cancelActiveTool();
      this.status.set(`Created "${addedName}".`);
    });
  }
}

function describe(tiles: CoordsXY[]): string {
  if (tiles.length === 0)
    return introduction;
  const { objects, total } = sampleScenery(tiles);
  return total === 0
    ? "There is no small scenery here."
    : `Scenery found: ${total} (${objects.length} different)`;
}
