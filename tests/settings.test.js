import assert from "node:assert/strict";
import { test } from "node:test";
import { full, Game, palette, sceneryDesc } from "./harness.js";

const [brushSize, density] = [0, 1]; // The spinners on the main tab
const palettes = [palette("AAA", sceneryDesc(full)), palette("AAB", sceneryDesc(full))];

const mainTab = game => {
  const { widgets } = game.window("Forest Forge");
  const dropdown = widgets.find(w => w.type === "dropdown");
  return {
    palette: dropdown.items[dropdown.selectedIndex],
    tool: ["Fill", "Sculpt"].filter(name => game.widget(name).isPressed).join(),
    numbers: widgets.filter(w => w.type === "spinner").map(w => Number(w.text))
  };
};

function start(options = { palettes }) {
  const game = new Game(options);
  game.openPlugin();
  return game;
}

function restart(game) {
  const restarted = game.restart();
  restarted.openPlugin();
  return restarted;
}

test("starts with the defaults, and stores nothing until something changes", () => {
  const game = start();
  assert.deepEqual(mainTab(game), { palette: "AAA", tool: "Fill", numbers: [1, 10] });
  assert.equal(game.settings, undefined);
});

test("remembers each setting on the main tab", () => {
  const game = start();
  game.window("Forest Forge").widgets.find(w => w.type === "dropdown").onChange(1);
  game.click("Sculpt");
  game.setSpinner(brushSize, 7);
  game.setSpinner(density, 4);
  const expected = { palette: "AAB", tool: "Sculpt", numbers: [7, 4] };
  const restarted = restart(game);
  assert.deepEqual(mainTab(restarted), expected);
  assert.deepEqual(mainTab(restart(restarted)), expected);
  assert.ok(restarted.widget("Apply").isDisabled);
});

test("the remembered settings are used by the tool", () => {
  const game = start();
  game.click("Sculpt");
  game.setSpinner(brushSize, 3);
  const restarted = restart(game);
  for (const g of [game, restarted]) {
    g.click("Activate tool");
    g.mouse("onMove", 8, 8);
  }
  assert.equal(restarted.ui.tool.id, "forestForgeSculpt");
  assert.ok(restarted.selection.size > 1);
  assert.deepEqual(restarted.selection, game.selection);
});

test("remembers the palette by name, wherever it was selected", () => {
  const changes = {
    "the palette list": [game => game.selectPalette("Desert"), "Desert"],
    // Gets the same position in the list as the palette that was selected before
    "a new palette": [game => {
      game.selectPalette("AAB");
      game.click("Create new palette");
      game.textInput.callback("AAAA");
    }, "AAAA"]
  };
  for (const [name, [change, expected]] of Object.entries(changes)) {
    const game = start();
    game.showTab(1);
    change(game);
    assert.equal(mainTab(restart(game)).palette, expected, name);
  }
});

test("selects the first palette if the remembered one is gone", () => {
  const settings = { palette: { name: "Gone", type: 1 }, tool: "fill", brushSize: 1, density: 10 };
  assert.equal(mainTab(start({ palettes, settings })).palette, "AAA");
});

test("ignores stored values that make no sense", () => {
  const settings = { tool: "axe", brushSize: 900, density: "lots" };
  const game = start({ palettes, settings });
  assert.deepEqual(mainTab(game), { palette: "AAA", tool: "Fill", numbers: [25, 10] });
  // The spinner hides a size that is too large, but saving shows what is used
  game.click("Sculpt");
  assert.equal(game.settings.brushSize, 25);
});
