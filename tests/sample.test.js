import assert from "node:assert/strict";
import { test } from "node:test";
import { colourable, full, Game, palette, quarter, sceneryDesc, tall, threeColours } from "./harness.js";

const introduction = "Select scenery to make a palette from.";

function startSampling(game) {
  game.openPlugin();
  game.showTab(2);
  game.click("Activate tool");
  return game;
}

function select(game, x, y) {
  game.mouse("onDown", x, y);
  game.mouse("onUp", x, y);
  return game;
}

function create(game, name = "Sampled") {
  game.click("Create palette");
  game.enterName(name);
  return game.stored(name)?.objects;
}

// Land is at height 14 by default
const element = (object, properties) =>
  ({ type: "small_scenery", object: object.index, quadrant: 0, primaryColour: 0, secondaryColour: 0, tertiaryColour: 0, baseHeight: 14, ...properties });

/** Samples one tile with these elements. */
function sample(...elements) {
  const game = new Game();
  elements.forEach(e => game.addElement(5, 5, e));
  return create(select(startSampling(game), 5, 5));
}

test("sampling a filled area gives the palette it was filled with", () => {
  const original = [
    sceneryDesc(tall, { verticalOffset: 6 }),
    sceneryDesc(full),
    sceneryDesc(quarter, { verticalOffset: 1 }),
    sceneryDesc(quarter),
    sceneryDesc(threeColours, { primaryColour: 5, secondaryColour: 6, tertiaryColour: 7 }),
    sceneryDesc(threeColours, { primaryColour: 8, secondaryColour: 6, tertiaryColour: 7, verticalOffset: 2 })
  ];
  // Slopes with all four corners up are not used by the game
  const slopes = Array.from({ length: 32 }, (_, i) => i).filter(slope => (slope & 15) !== 15);
  const game = new Game({ palettes: [palette("AAA", ...original)] })
    .setLand((x, y) => ({ baseHeight: 30 + x, slope: slopes[(x + y * 7) % slopes.length] }));
  game.apply({ from: 1, to: 18 }).tick();
  startSampling(game);
  game.mouse("onDown", 1, 1);
  for (let y = 1; y <= 18; y++) {
    game.mouse("onMove", 1, y);
    game.mouse("onMove", 18, y);
  }
  game.mouse("onUp", 18, 18);

  const withoutWeight = objects => objects.map(o => JSON.stringify({ ...o, weight: 0 })).sort();
  assert.deepEqual(withoutWeight(create(game)), withoutWeight(original));
});

test("weights follow how common each object is, among those of the same size", () => {
  const several = (count, ...args) => Array.from({ length: count }, () => element(...args));
  const weights = objects => objects.map(o => [o.identifier.split(".").pop(), o.weight]);
  assert.deepEqual(weights(sample(...several(2, full), ...several(4, tall), ...several(3, quarter), ...several(3, colourable))),
    [["tall", 2], ["full", 1], ["quarter", 1], ["colourable", 1]]);
  assert.deepEqual(weights(sample(...several(90, full), ...several(40, tall), ...several(1, quarter), ...several(500, colourable))),
    [["full", 9], ["colourable", 9], ["tall", 4], ["quarter", 1]]);
});

test("only samples small scenery that can be seen", () => {
  assert.deepEqual(sample(
    { type: "footpath" },
    element(full),
    element(tall, { isGhost: true }),
    element(tall, { isHidden: true }),
    element(quarter, { baseHeight: 11 }), // Three units high, so entirely underground
    element(colourable, { baseHeight: 12, primaryColour: 5 })
  ), [sceneryDesc(full), sceneryDesc(colourable, { primaryColour: 5, verticalOffset: 2 })]);
});

test("vertical offsets stay within what the editor allows", () => {
  assert.deepEqual(sample(element(tall, { baseHeight: 2 }), element(full, { baseHeight: 20 })).map(o => o.verticalOffset), [9, 0]);
});

test("describes the selected scenery after each stroke", () => {
  const game = new Game();
  game.addElement(5, 5, element(full));
  game.addElement(6, 5, element(full));
  game.addElement(6, 5, element(quarter));
  startSampling(game);
  assert.ok(game.labels.includes(introduction));
  select(game, 1, 1);
  assert.ok(game.labels.includes("There is no small scenery here."));
  select(game, 5, 5);
  select(game, 6, 5);
  assert.ok(game.labels.includes("Scenery found: 3 (2 different)"), game.labels.join(" | "));
  game.click("Remove");
  select(game, 6, 5);
  assert.ok(game.labels.includes("Scenery found: 1 (1 different)"), game.labels.join(" | "));
  game.click("Cancel");
  assert.ok(game.labels.includes(introduction));
  assert.equal(game.selection.size, 0);
});

test("explains what is missing", () => {
  const game = new Game();
  game.openPlugin();
  game.showTab(2);
  game.click("Create palette");
  game.click("Activate tool");
  select(game, 1, 1);
  game.click("Create palette");
  assert.deepEqual(game.errors, ["Activate the tool and select some small scenery first.", "Select some small scenery first."]);
  assert.equal(game.textInput, undefined);
});

test("the new palette is selected on every tab", () => {
  // Also when it takes the position of the palette that was selected
  for (const name of ["A", "AAA", "ZZZ"]) {
    const game = new Game();
    game.addElement(5, 5, element(tall));
    select(startSampling(game), 5, 5);
    game.click("Create palette");
    game.enterName(" ");
    assert.equal(game.selection.size, 1, "a blank name should keep the selection");
    game.click("Create palette");
    game.enterName(name);
    const added = name === "AAA" ? "AAA 1" : name;
    assert.ok(game.labels.includes(`Created "${added}".`), game.labels.join(" | "));
    assert.equal(game.ui.tool, null);
    assert.equal(game.selection.size, 0);

    game.showTab(1);
    assert.equal(game.paletteNames[game.highlightedRows[0]], added);
    assert.deepEqual([...game.objectRows].map(row => row[0]), ["tall"]);
    game.showTab(0);
    const dropdown = game.window("Forest Forge").widgets.find(w => w.type === "dropdown");
    assert.equal(dropdown.items[dropdown.selectedIndex], added);
    assert.deepEqual(game.placed, []);
  }
});

test("only one tool is active at a time, and closing the window stops it", () => {
  const game = startSampling(new Game());
  game.showTab(0);
  game.click("Activate tool");
  game.showTab(2);
  game.click("Activate tool"); // Would be "Cancel" if it were still active
  game.showTab(1);
  game.selectPalette("AAA");
  game.click("Add a new object by selecting from the map");
  game.showTab(2);
  game.click("Activate tool");
  assert.equal(game.ui.tool.id, "forestForgeSample");
  game.window("Forest Forge").close();
  assert.equal(game.ui.tool, null);
  assert.equal(game.selection.size, 0);
  assert.ok(!game.hasGridlines);
});

test("sampling sends nothing to the server", () => {
  const game = new Game({ mode: "client", playerId: 1, permissions: { 1: [] } });
  game.addElement(5, 5, element(full));
  assert.equal(create(select(startSampling(game), 5, 5)).length, 1);
  assert.equal(game.sent.length, 0);
  assert.deepEqual(game.errors, []);
});
