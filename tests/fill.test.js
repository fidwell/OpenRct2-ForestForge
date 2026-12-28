import assert from "node:assert/strict";
import { test } from "node:test";
import { full, Game, palette, quadrantCentres, quarter, sceneryDesc, tileElementHeight } from "./harness.js";

const tileOf = p => `${p.x / 32},${p.y / 32}`;
const filledTiles = game => new Set(game.placed.map(tileOf));

function fillTile(game) {
  game.apply().tick();
  return game;
}

test("fills every tile, with several objects per tile", () => {
  const game = fillTile(new Game());
  assert.equal(filledTiles(game).size, 100);
  assert.ok(game.placed.length > 150);
});

test("skips tiles that already have something on them", () => {
  const game = new Game();
  game.addElement(5, 5, { type: "footpath" });
  game.addElement(6, 6, { type: "small_scenery", isGhost: true });
  fillTile(game);
  assert.ok(!filledTiles(game).has("5,5"));
  assert.ok(filledTiles(game).has("6,6"), "ghosts should be ignored");

  const count = game.placed.length;
  fillTile(game);
  assert.equal(game.placed.length, count);
});

test("density sets the share of tiles that are filled", () => {
  const filledAt = density => {
    const game = new Game();
    game.openPlugin();
    game.setSpinner(1, density);
    return filledTiles(fillTile(game)).size;
  };
  assert.equal(filledAt(10), 100);
  const nine = filledAt(9);
  assert.ok(nine >= 80 && nine < 100, `density 9 filled ${nine}%`);
  const one = filledAt(1);
  assert.ok(one >= 2 && one <= 20, `density 1 filled ${one}%`);
});

test("skips tiles under water", () => {
  const game = new Game().setLand(x => ({ waterHeight: x < 7 ? 0 : x < 10 ? 144 : 112 }));
  fillTile(game);
  const columns = [...new Set(game.placed.map(p => p.x / 32))].sort((a, b) => a - b);
  assert.deepEqual(columns, [4, 5, 6, 10, 11, 12, 13]);
});

test("places objects without a vertical offset on the surface", () => {
  // Any other height makes the game draw supports, which show on slopes
  const game = fillTile(new Game().setLand(() => ({ slope: 3 })));
  assert.ok(game.placed.every(p => p.z === 0));
});

test("never buries objects below the bottom of the map", () => {
  const palettes = [palette("AAA", sceneryDesc(full, { verticalOffset: 5 }), sceneryDesc(quarter, { verticalOffset: 5 }))];
  for (const baseHeight of [2, 5]) {
    const game = fillTile(new Game({ palettes }).setLand(() => ({ baseHeight })));
    assert.ok(game.placed.length > 0);
    assert.ok(game.placed.every(p => p.z === 8), `land height ${baseHeight}`);
  }
});

test("buries objects at the same depth on every kind of slope", () => {
  const offset = 4;
  const baseHeight = 30;
  const palettes = [palette("AAA", sceneryDesc(full, { verticalOffset: offset }), sceneryDesc(quarter, { verticalOffset: offset }))];
  // Slopes with all four corners up are not used by the game
  const slopes = Array.from({ length: 32 }, (_, i) => i).filter(slope => (slope & 15) !== 15);
  const slopeAt = (x, y) => slopes[(x + y * 7) % slopes.length];
  const game = new Game({ palettes }).setLand((x, y) => ({ baseHeight, slope: slopeAt(x, y) }));
  game.apply({ from: 1, to: 18 }).tick();

  const seen = new Set();
  for (const p of game.placed) {
    const slope = slopeAt(p.x / 32, p.y / 32);
    const [x, y] = p.object === full.index ? [16, 16] : quadrantCentres[p.quadrant];
    const expected = Math.floor(tileElementHeight(baseHeight * 8, slope, x, y) / 8) - offset;
    assert.equal(p.z / 8, expected, `slope ${slope} at ${x},${y}`);
    seen.add(`${slope} ${x},${y}`);
  }
  assert.equal(seen.size, slopes.length * 5, "every slope and position should be tested");
});
