import { MapUtilities } from "../helpers/mapUtilities";

export type BrushMode = "add" | "remove";

/** A tool that the user drags over the map. */
export abstract class BrushTool {
  protected isDragging = false;
  protected hoverTile: CoordsXY | undefined = undefined;
  private isCancelling = false;
  private turnedOnGridlines = false;

  onCancel?: () => void;
  onStrokeEnd?: () => void;

  constructor(
    private readonly name: string,
    private readonly cursor: CursorType,
    protected readonly getBrushSize: () => number,
    protected readonly getBrushMode: () => BrushMode) {
  }

  activate(): void {
    if (ui.tool?.id === this.name)
      return;

    ui.activateTool({
      id: this.name,
      cursor: this.cursor,
      filter: ["terrain"],
      onDown: a => this.down(a),
      onUp: a => this.up(a),
      onMove: a => this.move(a),
      onFinish: () => this.cancel()
    });

    // Check this after activating, since that cancels the previous tool, which may hide its own gridlines
    if (!isGridOverlayOn()) {
      toggleGridOverlay(true);
      this.turnedOnGridlines = true;
    }
  }

  cancel(): void {
    if (this.isCancelling)
      return;
    this.isCancelling = true;
    this.isDragging = false;
    this.hoverTile = undefined;
    this.reset();
    ui.tileSelection.tiles = [];
    if (this.turnedOnGridlines) {
      toggleGridOverlay(false);
      this.turnedOnGridlines = false;
    }
    if (ui.tool?.id === this.name) {
      ui.tool.cancel();
    }
    this.isCancelling = false;
    if (this.onCancel)
      this.onCancel();
  }

  refreshPreview(): void {
    if (!this.isDragging) {
      this.updateHighlight();
    }
  }

  /** Called when the mouse button is pressed. Return false to ignore this stroke. */
  protected beginStroke(): boolean {
    return true;
  }

  /** Called when the brush has moved over these tiles while dragging. */
  protected abstract brush(path: CoordsXY[]): void;

  /** Returns the tiles to highlight. */
  protected abstract getPreviewTiles(): CoordsXY[];

  /** Clears any state when the tool is cancelled. */
  protected reset(): void { }

  private down(args: ToolEventArgs): void {
    const location = toTile(args);
    this.hoverTile = location;
    this.isDragging = this.beginStroke();
    if (location && this.isDragging) {
      this.brush([location]);
    }
    this.updateHighlight();
  }

  private up(args: ToolEventArgs): void {
    this.isDragging = false;
    this.hoverTile = toTile(args);
    this.updateHighlight();
    this.onStrokeEnd?.();
  }

  private move(args: ToolEventArgs): void {
    const location = toTile(args);
    const previous = this.hoverTile;
    this.hoverTile = location;
    const hasMoved = location?.x !== previous?.x || location?.y !== previous?.y;
    if (location && hasMoved && this.isDragging) {
      // The mouse can skip tiles when it moves quickly, so fill in the path it took
      this.brush(MapUtilities.tilesOnLine(previous ?? location, location));
    }
    this.updateHighlight();
  }

  private updateHighlight(): void {
    ui.tileSelection.tiles = this.getPreviewTiles().map(c => MapUtilities.toMapCoords(c));
  }
}

function toTile(args: ToolEventArgs): CoordsXY | undefined {
  if (!args.mapCoords || args.tileElementIndex === undefined)
    return undefined;
  const tile = MapUtilities.toTileCoords(args.mapCoords);
  return MapUtilities.isOnMap(tile) ? tile : undefined;
}

const viewportFlagGridlines = (1 << 7);
function isGridOverlayOn(): boolean {
  return (ui.mainViewport.visibilityFlags & viewportFlagGridlines) !== 0;
}

function toggleGridOverlay(value: boolean): void {
  if (value) {
    ui.mainViewport.visibilityFlags |= viewportFlagGridlines;
  } else {
    ui.mainViewport.visibilityFlags &= ~(viewportFlagGridlines);
  }
}
