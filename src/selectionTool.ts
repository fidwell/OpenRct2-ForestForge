import { BrushTool } from "./brushTool";
import { MapUtilities } from "./helpers/mapUtilities";
import { requestFill } from "./services/fillAction";
import { FillSettings } from "./services/fillSettings";

/** Selects tiles, which are then filled all at once. */
export class SelectionTool extends BrushTool {
  private selection: CoordsXY[] = [];
  private readonly selectionKeys = new Set<string>();

  apply(settings: FillSettings): void {
    if (requestFill(this.selection, settings)) {
      this.cancel();
    }
  }

  protected override reset(): void {
    this.selection = [];
    this.selectionKeys.clear();
  }

  protected override brush(path: CoordsXY[]): void {
    const tiles = MapUtilities.brushTilesAlong(path, this.getBrushSize());

    if (this.getBrushMode() === "add") {
      for (const tile of tiles) {
        const key = MapUtilities.tileKey(tile);
        if (this.selectionKeys.has(key))
          continue;
        this.selectionKeys.add(key);
        this.selection.push(tile);
      }
    } else {
      for (const tile of tiles) {
        this.selectionKeys.delete(MapUtilities.tileKey(tile));
      }
      this.selection = this.selection.filter(t => this.selectionKeys.has(MapUtilities.tileKey(t)));
    }
  }

  protected override getPreviewTiles(): CoordsXY[] {
    if (!this.hoverTile)
      return this.selection;

    const brush = MapUtilities.brushTiles(this.hoverTile, this.getBrushSize());
    if (this.getBrushMode() === "add")
      return this.selection.concat(brush.filter(t => !this.selectionKeys.has(MapUtilities.tileKey(t))));

    const removeKeys = new Set<string>(brush.map(MapUtilities.tileKey));
    return this.selection.filter(t => !removeKeys.has(MapUtilities.tileKey(t)));
  }
}
