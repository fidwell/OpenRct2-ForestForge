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

test("the eyedropper stops when the selection changes", () => {
  const changes = {
    "another object": game => game.selectObject(1),
    "another palette": game => game.selectPalette("BBB"),
    "a built-in palette": game => game.selectPalette("Desert"),
    "another palette on the main tab": game => {
      game.showTab(0);
      game.window("Forest Forge").widgets.find(w => w.type === "dropdown").onChange(1);
    },
    "a duplicated object": game => game.click("Duplicate selected object"),
    "a copied palette": game => game.click("Copy selected palette"),
    // Sorts before the selected palette, so it gets the same position in the list
    "a new palette": game => {
      game.click("Create new palette");
      game.enterName("A");
    }
  };
  for (const button of [addObject, changeObject]) {
    for (const [name, change] of Object.entries(changes)) {
      const game = editorWith(palette("AAA", sceneryDesc(full), sceneryDesc(quarter)), palette("BBB", sceneryDesc(full)));
      game.click(button);
      assert.ok(game.ui.tool);
      change(game);
      assert.equal(game.ui.tool, null, `${button}: ${name}`);
      assert.ok(!game.labels.some(label => label.startsWith("Click a small")), `${button}: ${name}`);
    }
  }
});

test("the eyedropper stays active while the selected object is edited", () => {
  for (const [button, expected] of [[addObject, [full, quarter, colourable]], [changeObject, [full, colourable]]]) {
    const game = editorWith(palette("AAA", sceneryDesc(full), sceneryDesc(quarter)));
    game.selectObject(1);
    game.click(button);
    game.setSpinner(0, 4);
    game.selectObject(1);
    assert.ok(game.ui.tool);
    game.pick(colourable);
    assert.deepEqual(identifiers(game.stored("AAA")), expected.map(o => o.identifier));
    assert.equal(game.ui.tool, null);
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

test("closing the window cancels the eyedropper and the delete dialog", () => {
  const game = editorWith(palette("AAA", sceneryDesc(full)));
  game.click("Delete selected object");
  game.click(addObject);
  game.window("Forest Forge").close();
  assert.equal(game.ui.tool, null);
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
  assert.equal(game.objectRows[0][3].split(", ").length, 3);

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
  assert.ok(game.objectRows.some(row => Number(row[1]) > 0));
});

const addHint = "Click a small scenery object to add a new item.";
const replaceHint = "Click a small scenery object to replace this item.";
const pickHints = game => game.labels.filter(label => [addHint, replaceHint].includes(label));

test("the eyedropper shows that it is active, and clicking it again stops it", () => {
  const game = editorWith(palette("AAA", sceneryDesc(full)));
  const isPressed = () => [addObject, changeObject].map(name => !!game.widget(name).isPressed);
  game.click(addObject);
  assert.deepEqual(isPressed(), [true, false]);
  assert.deepEqual(pickHints(game), [addHint]);

  game.click(changeObject);
  assert.deepEqual(isPressed(), [false, true]);
  assert.deepEqual(pickHints(game), [replaceHint]);

  game.click(changeObject);
  assert.deepEqual(isPressed(), [false, false]);
  assert.deepEqual(pickHints(game), []);
  assert.equal(game.ui.tool, null);

  game.click(addObject);
  game.pick(quarter);
  assert.deepEqual(isPressed(), [false, false]);
  assert.deepEqual(pickHints(game), []);

  // Such as when another tool is activated, or Escape is pressed
  game.click(addObject);
  game.ui.tool.cancel();
  assert.deepEqual(isPressed(), [false, false]);
});

test("the eyedropper explains a wrong click, and stays active", () => {
  const game = editorWith(palette("AAA"));
  game.click(addObject);
  game.mouse("onDown", 5, 5);
  game.mouse("onDown");
  assert.deepEqual(game.errors, ["That isn't a small scenery object.", "That isn't a small scenery object."]);
  assert.equal(game.stored("AAA").objects.length, 0);
  game.pick(quarter);
  assert.equal(game.stored("AAA").objects.length, 1);
});

test("the highlighted rows follow what is being edited", () => {
  const game = editorWith(palette("AAA", sceneryDesc(full), sceneryDesc(quarter), sceneryDesc(colourable)), palette("BBB", sceneryDesc(full)));
  assert.deepEqual(game.highlightedRows, [0, 0]);
  game.selectObject(2);
  assert.deepEqual(game.highlightedRows, [0, 2]);
  game.setSpinner(0, 5);
  assert.deepEqual(game.highlightedRows, [0, 2]);
  assert.equal(game.stored("AAA").objects[2].weight, 5);

  game.click("Duplicate selected object");
  assert.deepEqual(game.highlightedRows, [0, 3]);
  game.click("Delete selected object");
  game.click("Delete");
  assert.deepEqual(game.highlightedRows, [0, 2], "the last object was deleted");
  game.selectObject(0);
  game.click("Delete selected object");
  game.click("Delete");
  assert.deepEqual(game.highlightedRows, [0, 0]);
  assert.deepEqual(identifiers(game.stored("AAA")), [quarter.identifier, colourable.identifier]);

  game.click("Copy selected palette");
  assert.deepEqual(game.highlightedRows, [1, 0]);
  game.selectPalette("BBB");
  assert.deepEqual(game.highlightedRows, [2, 0]);
  game.selectPalette("Desert");
  assert.deepEqual(game.highlightedRows, [game.paletteNames.indexOf("Desert"), 0]);
});

test("the name dialog starts with the current name, and ignores blank ones", () => {
  const game = editorWith(palette("AAA"));
  game.click("Rename selected palette");
  assert.equal(game.textInput.initialValue, "AAA");
  game.enterName("  ");
  assert.deepEqual(game.storage.map(p => p.name), ["AAA"]);

  game.click("Create new palette");
  assert.equal(game.textInput.initialValue, "");
  game.enterName(" BBB ");
  assert.deepEqual(game.storage.map(p => p.name), ["AAA", "BBB"]);
});

test("the objects of a built-in palette can be viewed, but not changed", () => {
  const game = editorWith(palette("AAA", sceneryDesc(full)));
  const [first, second] = [full, threeColours];
  game.selectPalette("Desert");
  const list = game.window("Forest Forge").widgets.filter(w => w.type === "listview")[1];
  assert.ok(!list.isDisabled);

  // Load two of the palette's objects, so that they have a preview
  const identifiersShown = [0, 1].map(index => {
    game.selectObject(index);
    assert.equal(game.highlightedRows[1], index);
    return game.window("Forest Forge").widgets.filter(w => w.type === "groupbox")[1].text;
  });
  assert.notEqual(...identifiersShown);
  game.availableObjects = [first, second].map((object, index) => ({ ...object, identifier: identifiersShown[index] }));
  game.selectObject(0);
  assert.deepEqual(game.preview.map(image => image.id), [first.baseImageId]);
  game.selectObject(1);
  assert.deepEqual(game.preview.map(image => image.id), [second.baseImageId]);

  const { widgets } = game.window("Forest Forge");
  const isEditor = w => ["spinner", "colourpicker"].includes(w.type) || [addObject, changeObject, "Duplicate selected object", "Delete selected object"].includes(w.tooltip);
  assert.equal(widgets.filter(isEditor).length, 9);
  assert.ok(widgets.filter(isEditor).every(w => w.isDisabled));

  // Even if a click gets through, nothing changes
  game.selectPalette("AAA");
  game.selectPalette("Desert"); // Also lists the objects that are loaded now
  const before = structuredClone(game.objectRows);
  for (const widget of widgets.filter(isEditor)) {
    widget.onClick?.();
    widget.onIncrement?.();
    widget.onChange?.(5);
  }
  assert.equal(game.window("Confirm delete"), undefined);
  game.ui.tool?.cancel();
  game.selectPalette("AAA");
  game.selectPalette("Desert");
  assert.deepEqual(structuredClone(game.objectRows), before);
  assert.deepEqual(game.storage.map(p => p.name), ["AAA"]);

  game.selectPalette("AAA");
  assert.ok(widgets.filter(w => isEditor(w) && w.type !== "colourpicker").every(w => !w.isDisabled));
});
