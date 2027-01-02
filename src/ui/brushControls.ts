import { button, horizontal, label, spinner, store, WritableStore } from "openrct2-flexui";
import { maxBrushSize } from "../actions/sculptAction";
import { clamp } from "../helpers/mathUtilities";
import { BrushMode } from "../tools/brushTool";

/** The brush size and Add/Remove controls that the tools have in common. */
export class BrushControls {
  private readonly size: WritableStore<number>;
  private readonly mode = store<BrushMode>("add");
  private readonly isAdding = store<boolean>(true);
  private readonly isRemoving = store<boolean>(false);

  /** @param onChange Called when the player changes the brush. */
  constructor(private readonly onChange: () => void, initialSize: number = 1) {
    this.size = store<number>(initialSize);
  }

  readonly getSize = () => this.size.get();
  readonly getMode = () => this.mode.get();

  sizeRow() {
    return horizontal({
      content: [
        label({ text: "Brush size" }),
        spinner({
          value: this.size,
          minimum: 1,
          maximum: maxBrushSize,
          step: 1,
          onChange: (value: number) => {
            this.size.set(clamp(Math.floor(value), 1, maxBrushSize));
            this.onChange();
          }
        })
      ]
    });
  }

  modeRow() {
    return horizontal({
      content: [
        label({ text: "Mode" }),
        button({
          height: 18,
          text: "Add",
          isPressed: this.isAdding,
          onClick: () => this.setMode("add")
        }),
        button({
          height: 18,
          text: "Remove",
          isPressed: this.isRemoving,
          onClick: () => this.setMode("remove")
        })
      ]
    });
  }

  private setMode(mode: BrushMode): void {
    this.mode.set(mode);
    this.isAdding.set(mode === "add");
    this.isRemoving.set(mode === "remove");
    this.onChange();
  }
}
