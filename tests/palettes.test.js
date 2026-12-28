import assert from "node:assert/strict";
import { test } from "node:test";
import { colourable, colourInvisible, full, Game, palette, quarter, sceneryDesc } from "./harness.js";

const addObject = "Add a new object by selecting from the map";
const changeObject = "Change this object by selecting from the map";

const identifiers = stored => stored.objects.map(o => o.identifier);
const editorWith = (...palettes) => new Game({ palettes }).openPaletteEditor();

test("shows the first palette when the window opens", () => {
  const custom = editorWith(palette("AAA", sceneryDesc(full)));
  assert.equal(custom.objectRows.length, 1);
  assert.ok(!custom.widget("Delete selected object").isDisabled);

  const builtIn = editorWith();
  assert.ok(builtIn.objectRows.length > 0);
  assert.ok(!builtIn.widget("Copy selected palette").isDisabled);
  assert.ok(builtIn.widget("Delete selected palette").isDisabled);
});

test("the eyedropper copies the colour, if there is one", () => {
  const game = editorWith(palette("AAA"));
  game.click(addObject);
  game.pick(colourable, 9);
  game.click(addObject);
  game.pick(quarter, 9);
  assert.deepEqual(game.stored("AAA").objects.map(o => o.primaryColour), [9, colourInvisible]);
  assert.equal(game.ui.tool, null);
});

test("changing an object keeps its weight and vertical offset", () => {
  const game = editorWith(palette("AAA", sceneryDesc(full, { weight: 4, verticalOffset: 2 })));
  game.click(changeObject);
  game.pick(colourable, 9);
  assert.deepEqual(game.stored("AAA").objects, [sceneryDesc(colourable, { weight: 4, primaryColour: 9, verticalOffset: 2 })]);
});

test("the eyedropper edits the palette it was started from", () => {
  for (const [button, expected] of [[addObject, [full, quarter]], [changeObject, [quarter]]]) {
    for (const other of ["BBB", "Desert"]) {
      const game = editorWith(palette("AAA", sceneryDesc(full)), palette("BBB", sceneryDesc(full)));
      game.selectPalette(other);
      const rowsBefore = structuredClone(game.objectRows);
      game.selectPalette("AAA");

      game.click(button);
      game.selectPalette(other);
      game.pick(quarter);
      assert.deepEqual(identifiers(game.stored("AAA")), expected.map(o => o.identifier));
      game.selectPalette(other);
      assert.deepEqual(structuredClone(game.objectRows), rowsBefore, `${other} should not change`);
    }
  }
});

test("deleting an object uses the palette the dialog was opened from", () => {
  const game = editorWith(palette("AAA", sceneryDesc(full)), palette("BBB", sceneryDesc(full)));
  game.click("Delete selected object");
  game.selectPalette("BBB");
  game.click("Delete");
  assert.equal(game.stored("AAA").objects.length, 0);
  assert.equal(game.stored("BBB").objects.length, 1);
});

test("renaming keeps changes made while the dialog was open", () => {
  const game = editorWith(palette("AAA", sceneryDesc(full)));
  game.click("Rename selected palette");
  for (let i = 0; i < 2; i++) {
    game.click(addObject);
    game.pick(quarter);
  }
  game.enterName("Renamed");
  assert.equal(game.stored("AAA"), undefined);
  assert.equal(game.stored("Renamed").objects.length, 3);
});

test("renaming doesn't bring back a deleted palette", () => {
  const game = editorWith(palette("AAA"));
  game.click("Rename selected palette");
  game.click("Delete selected palette");
  game.click("Delete");
  game.enterName("Renamed");
  assert.deepEqual(game.storage, []);
});

test("deleting the first palette shows the next one", () => {
  const game = editorWith(palette("AAA", sceneryDesc(full)), palette("BBB", sceneryDesc(full), sceneryDesc(quarter)));
  game.click("Delete selected palette");
  game.click("Delete");
  assert.equal(game.stored("AAA"), undefined);
  assert.equal(game.objectRows.length, 2);
});

test("closing the window cancels the eyedropper and dialogs", () => {
  const game = editorWith(palette("AAA", sceneryDesc(full)));
  game.click("Rename selected palette");
  game.click("Delete selected object");
  game.click(addObject);
  game.window("Forest Forge").close();
  assert.equal(game.ui.tool, null);
  assert.equal(game.window("Palette name"), undefined);
  assert.equal(game.window("Confirm delete"), undefined);
});

test("copies get names that count up", () => {
  const game = editorWith(palette("AAA"));
  for (let i = 0; i < 3; i++) {
    game.selectPalette("AAA");
    game.click("Copy selected palette");
  }
  assert.deepEqual(game.storage.map(p => p.name).sort(), ["AAA", "AAA copy", "AAA copy 1", "AAA copy 2"]);

  game.click("Create new palette");
  game.enterName("AAA copy 1");
  assert.ok(game.stored("AAA copy 3"));
});
