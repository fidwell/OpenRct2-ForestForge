import assert from "node:assert/strict";
import { test } from "node:test";
import { Game } from "./harness.js";

function activated() {
  const game = new Game();
  game.openPlugin();
  game.click("Activate tool");
  return game;
}

test("a fast drag selects the whole path", () => {
  const game = activated();
  game.mouse("onDown", 2, 2);
  game.mouse("onMove", 12, 7);
  game.mouse("onUp", 12, 7);
  assert.equal(game.selection.size, 11);

  game.click("Remove");
  game.mouse("onDown", 2, 2);
  game.mouse("onMove", 12, 7);
  game.mouse("onUp", 12, 7);
  assert.equal(game.selection.size, 0);
});

test("leaving the map while dragging doesn't draw a line across it", () => {
  const game = activated();
  game.mouse("onDown", 2, 2);
  game.mouse("onMove");
  game.mouse("onMove", 12, 2);
  assert.deepEqual([...game.selection], ["2,2", "12,2"]);
});

for (const hadGridlines of [false, true]) {
  test(`leaves gridlines ${hadGridlines ? "on" : "off"} afterwards`, () => {
    const game = new Game();
    game.hasGridlines = hadGridlines;
    game.apply();
    assert.equal(game.hasGridlines, hadGridlines);

    game.click("Activate tool");
    assert.ok(game.hasGridlines);
    game.click("Cancel");
    assert.equal(game.hasGridlines, hadGridlines);
  });
}

test("Apply explains what is missing", () => {
  const game = new Game();
  game.openPlugin();
  game.click("Apply");
  game.click("Activate tool");
  game.click("Apply");
  assert.deepEqual(game.errors, ["Activate the tool and select some tiles first.", "Select some tiles first."]);
  assert.ok(game.ui.tool);
});

test("a failed Apply keeps the selection, so it can be retried", () => {
  const game = new Game();
  const objects = game.availableObjects;
  game.availableObjects = [];
  game.apply();
  assert.deepEqual(game.errors, ["None of this palette's objects are in this park."]);
  assert.ok(game.ui.tool);
  assert.equal(game.selection.size, 100);

  game.availableObjects = objects;
  game.click("Apply");
  assert.equal(game.ui.tool, null);
  game.tick();
  assert.ok(game.placed.length > 0);
});

test("Apply while paused keeps the selection, so it can be retried", () => {
  const game = new Game();
  game.isPaused = true;
  game.apply().tick();
  assert.deepEqual(game.errors, ["Unpause the game first."]);
  assert.equal(game.placed.length, 0);
  assert.ok(game.ui.tool);
  assert.equal(game.selection.size, 100);

  game.isPaused = false;
  game.click("Apply");
  game.tick();
  assert.ok(game.placed.length > 0);
});
