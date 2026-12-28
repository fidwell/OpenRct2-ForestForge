import assert from "node:assert/strict";
import { test } from "node:test";
import { colourable, fountain, full, Game, onlyTertiary, palette, quarter, sceneryDesc, threeColours, twoColours } from "./harness.js";

// What the game's own drawing uses where the object has no such colour
const [unchangedSecondary, unchangedTertiary] = [30, 18]; // Bright pink and yellow

const editorWith = (...descs) => new Game({ palettes: [palette("AAA", ...descs)] }).openPaletteEditor();
const ids = game => game.preview.map(image => image.id);

test("the preview follows the selected object", () => {
  const game = editorWith(sceneryDesc(full), sceneryDesc(quarter));
  assert.deepEqual(ids(game), [full.baseImageId]);
  game.selectObject(1);
  assert.deepEqual(ids(game), [quarter.baseImageId]);
  game.click("Delete selected object");
  game.click("Delete");
  assert.deepEqual(ids(game), [full.baseImageId]);
  game.click("Change this object by selecting from the map");
  game.pick(fountain);
  assert.deepEqual(ids(game), [fountain.baseImageId, fountain.baseImageId + 4], "with its water");
  game.selectPalette("Desert");
  assert.deepEqual(ids(game), []);
});

test("the preview only uses the colours that the object has", () => {
  const colours = { primaryColour: 1, secondaryColour: 2, tertiaryColour: 3 };
  const objects = [full, colourable, twoColours, threeColours, onlyTertiary];
  const game = editorWith(...objects.map(o => sceneryDesc(o, colours)));
  const shown = objects.map((_, index) => {
    game.selectObject(index);
    return game.preview[0].colours;
  });
  assert.deepEqual(shown, [
    [undefined, unchangedSecondary, unchangedTertiary],
    [1, unchangedSecondary, unchangedTertiary],
    [1, 2, unchangedTertiary],
    [1, 2, 3],
    [undefined, unchangedSecondary, 3]
  ]);
});

test("the preview changes along with a colour", () => {
  const game = editorWith(sceneryDesc(colourable, { primaryColour: 1 }));
  assert.equal(game.preview[0].colours[0], 1);
  game.widget("Primary colour").onChange(9);
  assert.equal(game.preview[0].colours[0], 9);
});

test("the preview is centred, and shows the top of tall objects", () => {
  const game = new Game({ palettes: [palette("AAA", sceneryDesc(full), sceneryDesc(quarter))] });
  game.images[full.baseImageId] = { width: 20, height: 30, offset: { x: -7, y: -28 } };
  game.images[quarter.baseImageId] = { width: 20, height: 300, offset: { x: -7, y: -290 } };
  game.openPaletteEditor();
  game.updateWindows();
  const widget = game.window("Forest Forge").widgets.find(w => w.type === "custom");

  const [small] = game.preview;
  const [left, top] = [small.x - 7, small.y - 28];
  assert.ok(Math.abs(left - (widget.width - left - 20)) <= 2, `left ${left} of ${widget.width}`);
  assert.ok(Math.abs(top - (widget.height - top - 30)) <= 2, `top ${top} of ${widget.height}`);
  game.selectObject(1);
  assert.equal(game.preview[0].y - 290, 0);
});

test("there is no preview of a missing object", () => {
  const game = editorWith(sceneryDesc({ identifier: "missing" }), sceneryDesc(full));
  assert.deepEqual(game.preview, []);
  game.selectObject(1);
  assert.deepEqual(ids(game), [full.baseImageId]);
});

test("hiding the colours doesn't move anything", () => {
  const game = editorWith(sceneryDesc(colourable), sceneryDesc(full));
  const window = game.window("Forest Forge");
  const layout = () => {
    game.updateWindows();
    return window.widgets.filter(w => w.type !== "colourpicker" && w.text !== "Colour").map(w => [w.type, w.x, w.y, w.width, w.height]);
  };
  const before = layout();
  game.selectObject(1);
  assert.deepEqual(layout(), before);
});
