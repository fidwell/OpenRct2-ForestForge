const tileSize = 32;
const heightUnit = 8; // Coordinate units per unit of baseHeight

// Bits of SurfaceElement.slope
const northUp = 1 << 0;
const eastUp = 1 << 1;
const southUp = 1 << 2;
const westUp = 1 << 3;
const steepFlag = 1 << 4; // One corner is down by two steps instead of one

const tileCentre: CoordsXY = { x: 16, y: 16 };
const quadrantCentres: CoordsXY[] = [
  { x: 8, y: 8 },
  { x: 8, y: 24 },
  { x: 24, y: 24 },
  { x: 24, y: 8 }
];

/**
 * Returns the height of the ground under a small scenery object, in units of baseHeight. It is
 * rounded down, like the game does, so objects on a slope are never left floating.
 * Takes plain numbers because a SurfaceElement must not be read after placing anything (see selectionFiller).
 * @param baseHeight The surface's baseHeight.
 * @param slope The surface's slope.
 * @param quadrant The quadrant the object is in, or undefined if it takes up the full tile.
 */
export function groundHeight(baseHeight: number, slope: number, quadrant: number | undefined): number {
  const position = quadrant === undefined ? tileCentre : quadrantCentres[quadrant];
  return baseHeight + Math.floor(heightAboveBase(slope, position) / heightUnit);
}

// Follows TileElementHeight in OpenRCT2 (src/openrct2/world/Map.cpp)
function heightAboveBase(slope: number, position: CoordsXY): number {
  // How far the position is towards each corner: 0 on the diagonal, 32 in the corner itself
  const north = position.x + position.y - tileSize;
  const east = position.x - position.y;
  const corners = [
    { isUp: (slope & northUp) !== 0, distance: north },
    { isUp: (slope & eastUp) !== 0, distance: east },
    { isUp: (slope & southUp) !== 0, distance: -north },
    { isUp: (slope & westUp) !== 0, distance: -east }
  ];
  const up = corners.filter(c => c.isUp).map(c => c.distance);

  switch (up.length) {
    case 1:
      return Math.max(0, up[0]) / 2;
    case 2:
      return isValley(slope)
        ? Math.abs(up[0]) / 2
        : (tileSize + up[0] + up[1]) / 4;
    case 3: {
      const down = corners.filter(c => !c.isUp)[0].distance;
      return (slope & steepFlag) !== 0
        ? (tileSize - down) / 2
        : (tileSize - Math.max(0, down)) / 2;
    }
    default:
      return 0;
  }
}

// Whether two opposite corners are up
function isValley(slope: number): boolean {
  const raised = slope & (northUp | eastUp | southUp | westUp);
  return raised === (northUp | southUp) || raised === (eastUp | westUp);
}
