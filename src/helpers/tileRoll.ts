/**
 * Returns a number from 0 up to (not including) 1 that looks random, but is always the same for a tile.
 *
 * Painting over a tile again then gives the same answer. With new random numbers, every pass of the
 * brush would fill some more of the gaps until none are left. It doesn't use a random number
 * generator, so it is also the same on every machine in a network game.
 * @param channel Use different channels for rolls that shouldn't be related.
 */
export function tileRoll(tile: CoordsXY, channel: number): number {
  // Every product stays below 2^53, so all machines calculate it exactly
  let hash = tile.x * 73856093 + tile.y * 19349663 + (channel + 1) * 83492791;
  for (let i = 0; i < 3; i++) {
    hash = ((hash ^ (hash >>> 15)) >>> 0) * 1540483;
  }
  return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296;
}
