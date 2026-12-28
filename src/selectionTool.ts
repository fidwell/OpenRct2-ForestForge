import { MapUtilities } from "./helpers/mapUtilities";
import { requestFill } from "./services/fillAction";
import { FillSettings } from "./services/fillSettings";

export type BrushMode = "add" | "remove";

export class SelectionTool {
  _isDragging = false;
  _selection: CoordsXY[] = [];
  readonly selectionKeys = new Set<string>();
  lastHoverTile: CoordsXY | undefined = undefined;
  private isCancelling = false;
  private turnedOnGridlines = false;

  constructor(
    readonly name: string,
    readonly cursor: CursorType,
    readonly getBrushSize: () => number,
    readonly getBrushMode: () => BrushMode) {
  }

  activate(): void {
    const tool = ui.tool;
    if (tool && tool.id === this.name)
      return;

    ui.activateTool({
      id: this.name,
      cursor: this.cursor,
      filter: ["terrain"],
      onDown: a => down(this, a),
      onUp: a => up(this, a),
      onMove: a => move(this, a),
      onFinish: () => this.cancel()
    });

    // Check this after activating, since that cancels the previous tool, which may hide its own gridlines
    if (!isGridOverlayOn()) {
      toggleGridOverlay(true);
      this.turnedOnGridlines = true;
    }
  }

  apply(settings: FillSettings): void {
    if (requestFill(this._selection, settings)) {
      this.cancel();
    }
  }

  refreshPreview(): void {
    if (!this._isDragging) {
      updateHighlight(this);
    }
  }

  cancel(): void {
    if (this.isCancelling)
      return;
    this.isCancelling = true;
    this._isDragging = false;
    this._selection = [];
    this.selectionKeys.clear();
    this.lastHoverTile = undefined;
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

  onCancel?: () => void;
}

function down(tool: SelectionTool, args: ToolEventArgs): void {
  const location = toTile(args);
  tool._isDragging = true;
  tool.lastHoverTile = location;
  if (location) {
    applyBrush(tool, location);
  }
  updateHighlight(tool);
}

function up(tool: SelectionTool, _args: ToolEventArgs): void {
  const location = toTile(_args);
  tool._isDragging = false;
  tool.lastHoverTile = location;
  updateHighlight(tool);
}

function move(tool: SelectionTool, args: ToolEventArgs): void {
  const location = toTile(args);
  const previous = tool.lastHoverTile;
  tool.lastHoverTile = location;
  if (location && tool._isDragging) {
    // The mouse can skip tiles when it moves quickly, so fill in the path it took
    for (const tile of MapUtilities.tilesOnLine(previous ?? location, location)) {
      applyBrush(tool, tile);
    }
  }
  updateHighlight(tool);
}

function toTile(args: ToolEventArgs): CoordsXY | undefined {
  if (!args.mapCoords || args.tileElementIndex === undefined)
    return undefined;
  const tile = MapUtilities.toTileCoords(args.mapCoords);
  return MapUtilities.isOnMap(tile) ? tile : undefined;
}

function applyBrush(tool: SelectionTool, center: CoordsXY): void {
  const tiles = getBrushTiles(center, tool.getBrushSize());
  const mode = tool.getBrushMode();

  if (mode === "add") {
    for (const tile of tiles) {
      const key = MapUtilities.tileKey(tile);
      if (tool.selectionKeys.has(key))
        continue;
      tool.selectionKeys.add(key);
      tool._selection.push(tile);
    }
  } else {
    const removeKeys = new Set<string>();
    for (const tile of tiles) {
      const key = MapUtilities.tileKey(tile);
      if (tool.selectionKeys.has(key)) {
        removeKeys.add(key);
        tool.selectionKeys.delete(key);
      }
    }
    if (removeKeys.size > 0) {
      tool._selection = tool._selection.filter(t => !removeKeys.has(MapUtilities.tileKey(t)));
    }
  }
}

function updateHighlight(tool: SelectionTool): void {
  ui.tileSelection.tiles = getPreviewTiles(tool).map(c => MapUtilities.toMapCoords(c));
}

function getPreviewTiles(tool: SelectionTool): CoordsXY[] {
  const center = tool.lastHoverTile;
  if (!center)
    return tool._selection;

  const brush = getBrushTiles(center, tool.getBrushSize());
  const mode = tool.getBrushMode();

  if (mode === "add") {
    const preview: CoordsXY[] = tool._selection.slice();
    const seen = new Set<string>(tool.selectionKeys);
    for (const tile of brush) {
      const key = MapUtilities.tileKey(tile);
      if (seen.has(key))
        continue;
      seen.add(key);
      preview.push(tile);
    }
    return preview;
  }

  const removeKeys = new Set<string>(brush.map(MapUtilities.tileKey));
  return tool._selection.filter(t => !removeKeys.has(MapUtilities.tileKey(t)));
}

function getBrushTiles(center: CoordsXY, size: number): CoordsXY[] {
  const radius = Math.max(0, Math.floor(size) - 1);
  const tiles: CoordsXY[] = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if ((dx * dx) + (dy * dy) <= radius * radius) {
        const tile = { x: center.x + dx, y: center.y + dy };
        if (MapUtilities.isOnMap(tile)) {
          tiles.push(tile);
        }
      }
    }
  }
  return tiles;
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
