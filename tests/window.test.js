import assert from "node:assert/strict";
import { test } from "node:test";
import { Game } from "./harness.js";

const [fillTab, paletteTab, sampleTab] = [0, 1, 2];
const padding = 5;

function openWindow() {
  const game = new Game();
  game.openPlugin();
  return { game, window: game.window("Forest Forge") };
}

test("the window can't be resized, whichever tabs are opened", () => {
  const { game, window } = openWindow();
  const sizes = [];
  const check = tab => {
    const size = `${window.width}x${window.height}`;
    assert.equal(window.isResizable, false, `tab ${tab} can be resized`);
    assert.equal(size, sizes[tab] ??= size, `tab ${tab} changed size`);
  };

  check(fillTab);
  // Covers every change from one tab to another
  for (const tab of [paletteTab, sampleTab, paletteTab, fillTab, sampleTab, fillTab]) {
    game.showTab(tab);
    check(tab);
    game.updateWindows();
    check(tab);
  }
});

test("the tabs are as high as their content", () => {
  const { game, window } = openWindow();
  for (const tab of [fillTab, paletteTab, sampleTab]) {
    game.showTab(tab);
    game.updateWindows();
    const bottom = Math.max(...window.widgets.map(w => w.y + w.height));
    assert.ok(Math.abs(window.height - bottom - padding) <= 1, `tab ${tab}: ${window.height} for content up to ${bottom}`);
    assert.ok(window.widgets.filter(w => w.isVisible !== false).every(w => w.width > 0 && w.x + w.width <= window.width), `tab ${tab} is too narrow`);
  }
});

test("the window opens at the right size after closing it on another tab", () => {
  const { game, window } = openWindow();
  const { width, height } = window;
  game.showTab(paletteTab);
  window.close();
  game.openPlugin();
  const reopened = game.window("Forest Forge");
  assert.equal(reopened.isResizable, false);
  assert.deepEqual([reopened.width, reopened.height], [width, height]);
});

test("each tab starts with a line about how to use it", () => {
  const { game, window } = openWindow();
  const introduction = () => {
    const [first] = window.widgets;
    assert.equal(first.type, "label");
    return first.text;
  };

  assert.equal(introduction(), "Select an area, then click Apply.");
  game.click("Sculpt");
  assert.equal(introduction(), "Drag to grow or clear a forest.");

  game.showTab(paletteTab);
  assert.equal(introduction(), "Choose a palette, then edit its objects below.");
  game.selectPalette("Desert");
  assert.equal(introduction(), "This palette is built in. Copy it to make changes.");

  game.showTab(sampleTab);
  assert.equal(introduction(), "Select scenery to make a palette from.");
});
