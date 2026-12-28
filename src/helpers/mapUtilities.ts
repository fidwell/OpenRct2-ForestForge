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
