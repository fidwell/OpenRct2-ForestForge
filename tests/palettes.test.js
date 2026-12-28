import assert from "node:assert/strict";
import { test } from "node:test";
import { colourable, defaultColour, full, Game, onlyTertiary, palette, quarter, sceneryDesc, threeColours, twoColours } from "./harness.js";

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
  assert.deepEqual(game.stored("AAA").objects.map(o => o.primaryColour), [9, defaultColour]);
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

const pickerNames = ["Primary colour", "Secondary colour", "Tertiary colour"];
const visiblePickers = game => pickerNames.filter(name => game.widget(name).isVisible);

test("shows a picker for each colour the object has", () => {
  const cases = [
    [full, []],
    [colourable, ["Primary colour"]],
    [threeColours, pickerNames],
    [twoColours, ["Primary colour", "Secondary colour"]],
    [onlyTertiary, ["Tertiary colour"]],
    [quarter, []]
  ];
  // Whichever object is shown first
  for (const [first] of cases) {
    const game = editorWith(palette("AAA", sceneryDesc(first), ...cases.map(([object]) => sceneryDesc(object))));
    for (const [i, [object, expected]] of cases.entries()) {
      game.selectObject(i + 1);
      game.updateWindows();
      assert.deepEqual(visiblePickers(game), expected, `${object.name} after ${first.name}`);
    }
  }
});

test("each colour is saved, and kept by other changes", () => {
  const game = editorWith(palette("AAA", sceneryDesc(threeColours)));
  pickerNames.forEach((name, i) => game.widget(name).onChange(i + 5));
  const colours = { primaryColour: 5, secondaryColour: 6, tertiaryColour: 7 };
  assert.deepEqual(game.stored("AAA").objects, [sceneryDesc(threeColours, colours)]);
  assert.equal(game.objectRows[0][4].split(", ").length, 3);

  game.setSpinner(0, 3);
  const expected = sceneryDesc(threeColours, { ...colours, weight: 3 });
  assert.deepEqual(game.stored("AAA").objects, [expected]);
  game.click("Duplicate selected object");
  assert.deepEqual(game.stored("AAA").objects, [expected, expected]);
  game.click("Copy selected palette");
  assert.deepEqual(game.stored("AAA copy").objects, [expected, expected]);
  game.click("Rename selected palette");
  game.enterName("BBB");
  assert.deepEqual(game.stored("BBB").objects, [expected, expected]);
});

test("the eyedropper copies every colour the object has", () => {
  const game = editorWith(palette("AAA"));
  for (const object of [threeColours, twoColours, onlyTertiary]) {
    game.click(addObject);
    game.pick(object, 5, 6, 7);
  }
  assert.deepEqual(game.stored("AAA").objects, [
    sceneryDesc(threeColours, { primaryColour: 5, secondaryColour: 6, tertiaryColour: 7 }),
    sceneryDesc(twoColours, { primaryColour: 5, secondaryColour: 6 }),
    sceneryDesc(onlyTertiary, { tertiaryColour: 7 })
  ]);
  game.selectObject(0);
  game.click(changeObject);
  game.pick(twoColours, 1, 2, 3);
  assert.deepEqual(game.stored("AAA").objects[0], sceneryDesc(twoColours, { primaryColour: 1, secondaryColour: 2 }));
});

test("built-in palettes bury some of their trees", () => {
  const game = editorWith();
  game.selectPalette("Coniferous forest");
  assert.ok(game.objectRows.some(row => Number(row[2]) > 0));
});
