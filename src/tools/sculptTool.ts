import { beginStroke, requestSculpt, SculptStroke } from "../actions/sculptAction";
import { MapUtilities } from "../helpers/mapUtilities";
import Palette from "../palettes/Palette";
import { BrushMode, BrushTool } from "./brushTool";

/** Grows or clears forest under the brush while dragging. */
export class SculptTool extends BrushTool {
  private stroke: SculptStroke | undefined = undefined;

  constructor(
    name: string,
    cursor: CursorType,
    getBrushSize: () => number,
    getBrushMode: () => BrushMode,
    private readonly getDensity: () => number,
    private readonly getPalette: () => Palette | undefined) {
    super(name, cursor, getBrushSize, getBrushMode);
  }

  protected override beginStroke(): boolean {
    this.stroke = beginStroke(this.getPalette(), this.getBrushMode(), this.getBrushSize(), this.getDensity());
    return this.stroke !== undefined;
  }

  protected override brush(path: CoordsXY[]): void {
    if (this.stroke) {
      requestSculpt(this.stroke, path);
    }
  }

  protected override getPreviewTiles(): CoordsXY[] {
    return this.hoverTile ? MapUtilities.brushTiles(this.hoverTile, this.getBrushSize()) : [];
  }
}
