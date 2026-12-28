export abstract class MapUtilities {
  public static tileKey(tile: CoordsXY): string {
    return `${tile.x},${tile.y}`;
  }

  public static toTileCoords(coord: CoordsXY): CoordsXY {
    return {
      x: coord.x >> 5,
      y: coord.y >> 5
    };
  }

  public static toMapCoords(coord: CoordsXY): CoordsXY {
    return {
      x: coord.x << 5,
      y: coord.y << 5
    };
  }

  public static isOnMap(tile: CoordsXY): boolean {
    return tile.x >= 0 && tile.x < map.size.x && tile.y >= 0 && tile.y < map.size.y;
  }

  /** Returns the tiles on a straight line, excluding `from` (unless it equals `to`) and including `to`. */
  public static tilesOnLine(from: CoordsXY, to: CoordsXY): CoordsXY[] {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    if (steps === 0)
      return [to];

    const tiles: CoordsXY[] = [];
    for (let i = 1; i <= steps; i++) {
      tiles.push({
        x: from.x + Math.round(dx * i / steps),
        y: from.y + Math.round(dy * i / steps)
      });
    }
    return tiles;
  }

  /** Returns the tiles under a round brush. */
  public static brushTiles(center: CoordsXY, size: number): CoordsXY[] {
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

  /** Returns the tiles under a round brush that moves over the path, once each. */
  public static brushTilesAlong(path: CoordsXY[], size: number): CoordsXY[] {
    const tiles = new Map<string, CoordsXY>();
    for (const center of path) {
      for (const tile of MapUtilities.brushTiles(center, size)) {
        tiles.set(MapUtilities.tileKey(tile), tile);
      }
    }
    return [...tiles.values()];
  }

  public static neighborTiles(tile: CoordsXY): CoordsXY[] {
    const neighbors: CoordsXY[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0)
          continue;
        neighbors.push({ x: tile.x + dx, y: tile.y + dy });
      }
    }
    return neighbors;
  }

  public static numberOfSelectedNeighbors(tile: CoordsXY, selectionKeys: Set<string>): number {
    return MapUtilities.neighborTiles(tile)
      .filter(t => selectionKeys.has(MapUtilities.tileKey(t)))
      .length;
  }

  // Quadrant neighbor counts: how many of the 3 tiles touching each quadrant are selected.
  // Quadrants: 0 towards (0,0), 1 towards (0,∞), 2 towards (∞,∞), 3 towards (∞,0).
  public static quadrantNeighborCounts(tile: CoordsXY, selectionKeys: Set<string>): number[] {
    const quadrantOffsets: [number, number][][] = [
      [[-1, -1], [-1, 0], [0, -1]],
      [[-1, 0], [-1, 1], [0, 1]],
      [[1, 0], [0, 1], [1, 1]],
      [[1, 0], [0, -1], [1, -1]]
    ];
    return quadrantOffsets.map(offsets =>
      offsets.filter(([dx, dy]) => selectionKeys.has(MapUtilities.tileKey({ x: tile.x + dx, y: tile.y + dy }))).length
    );
  }
}
