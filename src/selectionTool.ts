import { MapUtilities } from "./helpers/mapUtilities";
import Palette from "./palettes/Palette";
import fillSelectionWithScenery from "./services/selectionFiller";

export type BrushMode = "add" | "remove";

export class SelectionTool {
  _isDragging = false;
  _selection: CoordsXY[] = [];
  readonly selectionKeys = new Set<string>();
  lastHoverTile: CoordsXY | undefined = undefined;
  private isCancelling = false;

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

    toggleGridOverlay(true);
    ui.activateTool({
      id: this.name,
      cursor: this.cursor,
      filter: ["terrain"],
      onDown: a => down(this, a),
      onUp: a => up(this, a),
      onMove: a => move(this, a),
      onFinish: () => finish(this)
    });
  }

  apply(palette: Palette): void {
    fillSelectionWithScenery(this._selection, palette);
    this.cancel();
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
    toggleGridOverlay(false);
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
  tool.lastHoverTile = location;
  if (location && tool._isDragging) {
    applyBrush(tool, location);
  }
  updateHighlight(tool);
}

function finish(tool: SelectionTool): void {
  // Tool was cancelled externally (e.g. Escape or another tool). Clean up highlight, overlay, and UI state.
  tool.cancel();
}

function toTile(args: ToolEventArgs): CoordsXY | undefined {
  if (!args.mapCoords || args.tileElementIndex === undefined)
    return undefined;
  const tile = MapUtilities.toTileCoords(args.mapCoords);
  return isOnMap(tile) ? tile : undefined;
}

function isOnMap(tile: CoordsXY): boolean {
  return tile.x >= 0 && tile.x < map.size.x && tile.y >= 0 && tile.y < map.size.y;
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
        if (isOnMap(tile)) {
          tiles.push(tile);
        }
      }
    }
  }
  return tiles;
}

const viewportFlagGridlines = (1 << 7);
function toggleGridOverlay(value: boolean): void {
  if (value) {
    ui.mainViewport.visibilityFlags |= viewportFlagGridlines;
  } else {
    ui.mainViewport.visibilityFlags &= ~(viewportFlagGridlines);
  }
}
