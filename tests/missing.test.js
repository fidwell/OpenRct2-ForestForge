import assert from "node:assert/strict";
import { test } from "node:test";
import { full, Game, palette, quarter, sceneryDesc } from "./harness.js";

const missing = { identifier: "test.scenery_small.gone" };
const message = "1 of 3 objects not in this park";
const incomplete = palette("AAA",
  sceneryDesc(full), sceneryDesc(missing), sceneryDesc(missing, { primaryColour: 3 }), sceneryDesc(quarter));

test("the main tab counts missing objects, following the selected palette", () => {
  const game = new Game({ palettes: [incomplete, palette("BBB", sceneryDesc(full))] });
  game.openPlugin();
  assert.ok(game.labels.includes(message), game.labels.join(" | "));

  const dropdown = game.window("Forest Forge").widgets.find(w => w.type === "dropdown");
  dropdown.onChange(1);
  assert.ok(!game.labels.some(l => l.includes("not in this park")), game.labels.join(" | "));
  dropdown.onChange(0);
  assert.ok(game.labels.includes(message), game.labels.join(" | "));

  game.showTab(1);
  game.selectPalette("BBB");
  game.showTab(0);
  assert.ok(!game.labels.some(l => l.includes("not in this park")), game.labels.join(" | "));
});

test("the palette tab marks missing objects", () => {
  const game = new Game({ palettes: [incomplete] }).openPaletteEditor();
  assert.deepEqual([...game.objectRows].map(row => row[1]), ["full", "{RED}gone (missing)", "{RED}gone (missing)", "quarter"]);
  assert.ok(game.labels.includes(message), game.labels.join(" | "));
});

test("the counts update when objects are loaded and the window is opened again", () => {
  const game = new Game({ palettes: [incomplete] });
  game.openPlugin();
  game.window("Forest Forge").close();
  game.availableObjects = [...game.availableObjects, { ...missing, index: 3, name: "found", flags: 0, height: 24 }];
  game.openPlugin();
  assert.ok(!game.labels.includes(message), game.labels.join(" | "));
  game.window("Forest Forge").close();
  game.openPaletteEditor();
  assert.equal(game.objectRows[1][1], "found");
});

test("the rest of the palette is still used", () => {
  const game = new Game({ palettes: [incomplete] });
  game.apply().tick();
  assert.deepEqual(game.errors, []);
  assert.deepEqual([...new Set(game.placed.map(p => p.object))].sort(), [full.index, quarter.index]);
});

test("Apply explains why nothing can be placed", () => {
  for (const [objects, message] of [[[], "This palette has no objects."], [[sceneryDesc(missing)], "None of this palette's objects are in this park."]]) {
    const game = new Game({ palettes: [palette("AAA", ...objects)] });
    game.apply();
    assert.deepEqual(game.errors, [message]);
  }
});
