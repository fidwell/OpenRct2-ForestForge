import assert from "node:assert/strict";
import { test } from "node:test";
import { full, Game, NetworkGame, palette, quarter, colourable, sceneryDesc } from "./harness.js";

// Moves over every tile of a square, row by row
function sweep(from = 4, to = 13) {
  const points = [];
  for (let y = from; y <= to; y++) {
    for (let x = from; x <= to; x++)
      points.push([(y - from) % 2 ? to + from - x : x, y]);
  }
  return points;
}

function tilesWithScenery(game, from = 4, to = 13) {
  return sweep(from, to).filter(([x, y]) => game.scenery(x, y).length > 0).length;
}

function assertNothingOverlaps(game) {
  const spots = game.placed.map(p => `${p.x},${p.y},${p.object === full.index ? "full" : p.quadrant}`);
  assert.ok(spots.length > 0);
  assert.equal(new Set(spots).size, spots.length, "the same spot was filled twice");
}

const isTree = element => element.object === full.index;

test("plants while dragging", () => {
  const game = new Game().startSculpting();
  game.mouse("onDown", 5, 5);
  game.tick();
  assert.ok(game.scenery(5, 5).length > 0);
  assert.equal(game.scenery(7, 5).length, 0);
  game.mouse("onMove", 7, 5);
  game.tick();
  assert.ok(game.scenery(6, 5).length > 0 && game.scenery(7, 5).length > 0);
  assert.equal(game.refusedPlacements, 0);
  assert.deepEqual(game.cheats, { disableClearanceChecks: false, disableSupportLimits: false });
});

test("only highlights the brush", () => {
  const game = new Game().startSculpting({ brushSize: 2 }).drag([[5, 5], [9, 5]]);
  assert.deepEqual([...game.selection].sort(), ["10,5", "8,5", "9,4", "9,5", "9,6"]);
});

for (const density of [2, 5, 10]) {
  test(`painting repeatedly settles at density ${density}`, () => {
    const game = new Game().startSculpting({ brushSize: 3, density });
    game.drag(sweep(0, 19));
    const share = tilesWithScenery(game, 0, 19) / 400;
    assert.ok(Math.abs(share - density / 10) < 0.06, `${share} of the tiles were filled`);

    game.drag(sweep(0, 19));
    const count = game.placed.length;
    for (let i = 0; i < 3; i++)
      game.drag(sweep(0, 19));
    assert.equal(game.placed.length, count);
    assertNothingOverlaps(game);
  });

  test(`an area filled at density ${density} barely changes`, () => {
    const game = new Game();
    game.openPlugin();
    game.setSpinner(1, density);
    game.apply({ from: 0, to: 19 }).tick();
    const before = game.scenery();
    game.startSculpting({ brushSize: 3, density }).drag(sweep(0, 19));

    assert.equal(game.removed.length, 0);
    const after = new Set(game.scenery());
    assert.ok(before.every(e => after.has(e)), "existing scenery should stay");
    assert.ok(after.size < before.length * 1.45, `${before.length} objects became ${after.size}`);
    const forest = sweep(4, 15).filter(([x, y]) => game.scenery(x, y).length > 0);
    const trees = forest.filter(([x, y]) => game.scenery(x, y).some(isTree));
    assert.ok(trees.length / forest.length < 0.75, `${trees.length} of ${forest.length} tiles have trees`);
    assertNothingOverlaps(game);
  });
}

test("the inside of a forest has more trees than the edge", () => {
  const game = new Game().startSculpting({ brushSize: 3 }).drag(sweep(4, 15));
  const treeShare = tiles => tiles.filter(([x, y]) => game.scenery(x, y).some(isTree)).length / tiles.length;
  // The brush reaches two tiles further than the mouse
  const all = sweep(2, 17).filter(([x, y]) => game.scenery(x, y).length > 0);
  const isInside = ([x, y]) => Math.min(x - 2, y - 2, 17 - x, 17 - y) >= 3;
  const inside = treeShare(all.filter(isInside));
  const edge = treeShare(all.filter(([x, y]) => Math.min(x - 2, y - 2, 17 - x, 17 - y) === 0));
  assert.ok(inside > edge + 0.2, `inside ${inside}, edge ${edge}`);
});

test("completes sparse tiles without touching what is there", () => {
  const game = new Game();
  for (const [x, y] of sweep())
    game.addElement(x, y, { type: "small_scenery", object: quarter.index, quadrant: 2, baseZ: 112 });
  const before = game.scenery();
  game.startSculpting({ brushSize: 2 }).drag(sweep());
  assert.ok(before.every(e => game.scenery().includes(e)));
  assert.ok(game.scenery(8, 8).length > 1);
  assert.ok(game.placed.filter(p => p.x / 32 >= 4 && p.x / 32 <= 13 && p.y / 32 >= 4 && p.y / 32 <= 13)
    .every(p => p.object === full.index || p.quadrant !== 2));
});

test("leaves paths, water and other scenery alone", () => {
  const game = new Game();
  game.addElement(5, 5, { type: "footpath" });
  game.addElement(6, 6, { type: "small_scenery", object: colourable.index, quadrant: 0, baseZ: 112 });
  game.addElement(7, 7, { type: "small_scenery", object: quarter.index, quadrant: 0, baseZ: 112, isGhost: true });
  game.surface(8, 8).waterHeight = 144;
  game.startSculpting().drag(sweep());
  assert.equal(game.scenery(5, 5).length, 0);
  assert.equal(game.scenery(6, 6).length, 1);
  assert.ok(game.scenery(7, 7).length > 1, "ghosts should be ignored");
  assert.equal(game.scenery(8, 8).length, 0);
});

test("a palette without small objects plants a tree on every tile", () => {
  const game = new Game({ palettes: [palette("AAA", sceneryDesc(full))] }).startSculpting();
  game.drag(sweep()).drag(sweep());
  assert.equal(game.placed.length, 100);
  assertNothingOverlaps(game);
});

test("remove clears only the palette's objects", () => {
  const game = new Game();
  game.addElement(5, 5, { type: "footpath" });
  game.addElement(6, 6, { type: "small_scenery", object: colourable.index, quadrant: 0, baseZ: 112 });
  game.addElement(6, 6, { type: "small_scenery", object: quarter.index, quadrant: 0, baseZ: 112 });
  game.addElement(6, 6, { type: "small_scenery", object: full.index, quadrant: 0, baseZ: 96 });
  game.addElement(3, 3, { type: "small_scenery", object: quarter.index, quadrant: 1, baseZ: 112 });
  game.startSculpting({ mode: "Remove", density: 1 }).drag(sweep());
  assert.deepEqual(game.scenery(6, 6).map(e => e.object), [colourable.index]);
  assert.equal(game.scenery(3, 3).length, 1, "outside of the brush");
  assert.equal(game.removed.length, 2);
  assert.equal(game.placed.length, 0);
});

// While paused or hosting, the changes are made after several parts of the stroke have been handled
for (const [name, create] of [
  ["building while paused", () => Object.assign(new Game(), { isPaused: true, canBuildWhilePaused: true })],
  ["hosting", () => new Game({ mode: "server" })]
]) {
  test(`a fast stroke doesn't repeat changes while ${name}`, () => {
    const game = create().startSculpting({ brushSize: 4 });
    game.drag(sweep(6, 10), { afterMove() { } });
    game.tick();
    assertNothingOverlaps(game);
    assert.equal(game.refusedPlacements, 0);

    game.startSculpting({ mode: "Remove", brushSize: 4 });
    game.drag(sweep(6, 10), { afterMove() { } });
    game.tick();
    assert.equal(game.failedRemovals, 0);
    assert.equal(game.scenery().length, 0);

    // The finished changes must be forgotten, or these tiles would count as full
    const count = game.placed.length;
    game.startSculpting({ brushSize: 4 }).drag([[8, 8]], { afterMove() { } });
    game.tick();
    assert.ok(game.placed.length > count);
    game.startSculpting({ mode: "Remove", brushSize: 4 }).drag([[8, 8]], { afterMove() { } });
    game.tick();
    assert.equal(game.scenery().length, 0);
  });
}

for (const headless of [false, true]) {
  test(`stays in sync when players sculpt at the same time${headless ? " on a headless server" : ""}`, () => {
    const game = new NetworkGame({ headless });
    game.clients[1].addElement(8, 8, { type: "small_scenery", object: quarter.index, quadrant: 0, baseZ: 112, isGhost: true });
    const [first, second] = game.clients;
    const noTick = { afterMove() { } };
    for (const mode of ["Add", "Remove"]) {
      first.startSculpting({ mode, brushSize: 3, density: 8 });
      second.startSculpting({ mode, brushSize: 2, density: 8 });
      for (let x = 4; x < 12; x += 2) {
        first.drag([[x, 7], [x + 1, 7], [x + 2, 7]], noTick);
        second.drag([[x, 8], [x + 1, 8]], noTick);
        game.tick();
      }
      game.assertInSync();
    }
    assertNothingOverlaps(game.server);
    assert.equal(game.server.failedRemovals, 0);
    assert.equal(game.server.scenery().length, 0);
  });
}

test("a player without scenery permission can't sculpt", () => {
  const game = new NetworkGame({ permissions: { 0: ["scenery"], 1: ["chat"], 2: ["scenery"] } });
  const [client] = game.clients;
  client.startSculpting().drag([[5, 5], [6, 5], [7, 5]]);
  client.startSculpting({ mode: "Remove" }).drag([[5, 5], [6, 5], [7, 5]]);
  // One message per stroke, not per move
  assert.deepEqual(client.errors, ["You don't have permission to place scenery.", "You don't have permission to remove scenery."]);
  assert.equal(client.sent.length, 0);
});

test("explains once per stroke that the game is paused", () => {
  const game = new Game().startSculpting();
  game.isPaused = true;
  for (const mode of ["Add", "Remove"])
    game.startSculpting({ mode }).drag([[5, 5], [6, 5], [7, 5]]);
  assert.deepEqual(game.errors, ["Unpause the game first.", "Unpause the game first."]);
  assert.ok(game.ui.tool);

  game.isPaused = false;
  game.startSculpting().drag([[5, 5]]);
  assert.ok(game.placed.length > 0);
});

test("explains once per stroke when the palette can't be used", () => {
  const game = new Game();
  game.availableObjects = [];
  game.startSculpting().drag([[5, 5], [6, 5], [7, 5]]);
  assert.deepEqual(game.errors, ["None of this palette's objects are in this park."]);
});

test("the server refuses bad sculpt requests", () => {
  const valid = { path: [5, 5], mode: "remove", brushSize: 1, density: 10, objects: [] };
  const requests = [
    [0, valid, undefined],
    [1, valid, "No permission to change scenery."],
    [0, undefined, "Invalid request."],
    ...[{ path: [1, 999] }, { path: "11" }, { mode: "other" }, { brushSize: 1e9 }, { brushSize: 0 }, { density: 11 }, { objects: [null] }]
      .map(change => [0, { ...valid, ...change }, "Invalid request."])
  ];
  for (const [player, args, message] of requests) {
    const server = new Game({ mode: "server", headless: true });
    server.receive([{ name: "forestforge.sculpt", args, player }]);
    server.tick();
    assert.deepEqual(server.refusedActions, message ? [message] : [], JSON.stringify(args));
  }
});

test("switching tools keeps the tool active and drops the selection", () => {
  const game = new Game();
  game.openPlugin();
  game.click("Activate tool");
  game.mouse("onDown", 5, 5);
  game.mouse("onUp", 5, 5);
  assert.ok(!game.widget("Apply").isDisabled);

  game.click("Sculpt");
  assert.ok(game.widget("Apply").isDisabled);
  assert.ok(game.ui.tool);
  assert.ok(game.hasGridlines);
  assert.equal(game.selection.size, 0);
  game.widget("Cancel");

  game.click("Fill");
  assert.ok(!game.widget("Apply").isDisabled);
  game.click("Apply");
  assert.deepEqual(game.errors, ["Select some tiles first."]);
  game.click("Cancel");
  assert.equal(game.ui.tool, null);
  assert.ok(!game.hasGridlines);
});
