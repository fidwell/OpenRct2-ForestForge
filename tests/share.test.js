import assert from "node:assert/strict";
import { test } from "node:test";
import { colourable, full, Game, palette, quarter, sceneryDesc, threeColours } from "./harness.js";

const exportButton = "Export selected palette as text";
const importButton = "Import a palette from text";
const maxLength = 4096;

const editorWith = (...palettes) => new Game({ palettes }).openPaletteEditor();

function exportText(game) {
  game.click(exportButton);
  return game.textInput.initialValue;
}

/** The text of a custom palette. */
function textOf(custom) {
  const game = editorWith(custom);
  game.selectPalette(custom.name);
  return exportText(game);
}

function importText(text, game = editorWith()) {
  game.click(importButton);
  game.enterName(text);
  return game;
}

const shared = palette("Trees & {RED}; (bäume), 50%",
  sceneryDesc(full),
  sceneryDesc(quarter, { weight: 9, verticalOffset: 9 }),
  sceneryDesc(colourable, { weight: 2, primaryColour: 0 }),
  sceneryDesc(threeColours, { primaryColour: 55, secondaryColour: 1, tertiaryColour: 54 }),
  { ...sceneryDesc(full), identifier: "custom,object;with/odd (characters)" });

test("an exported palette is the same after importing it", () => {
  const game = importText(textOf(shared));
  assert.deepEqual(game.storage, [shared]);
  assert.equal(game.paletteNames[game.highlightedRows[0]], shared.name);
  assert.deepEqual(game.errors, []);
});

test("the text is short and has nothing that could get lost", () => {
  const text = textOf(palette("My palette", sceneryDesc(full, { weight: 3 }), sceneryDesc(colourable, { primaryColour: 37 })));
  assert.equal(text, "ForestForge(My%20palette;test/full,3;test/colourable,1,0,37)");
  assert.doesNotMatch(textOf(shared), /[\s{}]/);
});

test("every built-in palette can be exported and imported", () => {
  const game = editorWith();
  const names = [...game.paletteNames];
  assert.ok(names.length >= 12);
  for (const name of names) {
    game.selectPalette(name);
    const text = exportText(game);
    assert.ok(text.length < 1000, `${name}: ${text.length}`);
    const expected = editorWith();
    expected.selectPalette(name);
    expected.click("Copy selected palette");
    const imported = importText(text);
    assert.deepEqual(imported.stored(`${name} 1`).objects, expected.stored(`${name} copy`).objects, name);
  }
});

test("an empty palette can be shared", () => {
  assert.deepEqual(importText(textOf(palette("Empty"))).storage, [palette("Empty")]);
});

test("importing never replaces a palette", () => {
  const game = editorWith(palette("AAA", sceneryDesc(quarter)));
  importText("ForestForge(AAA;test/full,1)", game);
  assert.deepEqual(game.storage, [palette("AAA", sceneryDesc(quarter)), palette("AAA 1", sceneryDesc(full))]);
});

test("line breaks and spaces around the text are ignored", () => {
  const game = importText("  ForestForge(A%20B;test/fu\r\nll,1)\n");
  assert.deepEqual(game.storage, [palette("A B", sceneryDesc(full))]);
});

test("text that isn't a complete palette is refused", () => {
  const whole = "ForestForge(A;test/full,2,1,3)";
  const broken = [
    "hello", "{}", "ForestForge()", "ForestForge(%20;test/full,1)", "ForestForge(%;test/full,1)", "ForestForge(A;)",
    "ForestForge(A;test/full)", "ForestForge(A;,1)", "ForestForge(A;test/full,x)", "ForestForge(A;test/full,1.5)",
    "ForestForge(A;test/full,0)", "ForestForge(A;test/full,10)", "ForestForge(A;test/full,-1)", "ForestForge(A;test/full,1,10)",
    "ForestForge(A;test/full,1,0,56)", "ForestForge(A;test/full,1,0,0,0,0,0)", whole + whole,
    ...Array.from({ length: whole.length - 1 }, (_, i) => whole.slice(0, i + 1))
  ];
  for (const text of broken) {
    const game = importText(text);
    assert.equal(game.errors.length, 1, text);
    assert.deepEqual(game.storage, [], text);
  }
});

test("nothing happens if no text is entered", () => {
  const game = importText(" ");
  assert.deepEqual([game.errors, game.storage], [[], []]);
});

test("a palette that is too long for the game's text window isn't exported", () => {
  const withObjects = count => editorWith(palette("AAA", ...Array(count).fill(sceneryDesc(full))));
  const fits = Math.floor((maxLength - "ForestForge(AAA)".length) / ";test/full,1".length);

  const game = withObjects(fits);
  assert.ok(exportText(game).length <= maxLength);
  assert.ok(game.textInput.maxLength >= maxLength);

  const tooLong = withObjects(fits + 1);
  tooLong.click(exportButton);
  assert.equal(tooLong.textInput, undefined);
  assert.equal(tooLong.errors.length, 1);
});
