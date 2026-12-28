import assert from "node:assert/strict";
import { test } from "node:test";
import { Game, NetworkGame, palette, sceneryDesc, threeColours } from "./harness.js";

for (const headless of [false, true]) {
  test(`a client can fill${headless ? " on a headless server" : ""}`, () => {
    const game = new NetworkGame({ headless });
    game.clients[0].apply();
    game.tick();
    assert.ok(game.server.placed.length > 100);
    game.assertInSync();
  });
}

test("the host can fill", () => {
  const game = new NetworkGame();
  game.server.apply();
  game.tick();
  assert.ok(game.server.placed.length > 100);
  game.assertInSync();
});

test("a ghost on one machine doesn't cause a desync", () => {
  const game = new NetworkGame();
  game.clients[1].addElement(8, 8, { type: "small_scenery", isGhost: true });
  game.clients[0].apply();
  game.tick();
  game.assertInSync();
});

test("a player without scenery permission can't fill", () => {
  const game = new NetworkGame({ permissions: { 0: ["scenery"], 1: ["chat"], 2: ["scenery"] } });
  game.clients[0].apply();
  assert.deepEqual(game.clients[0].errors, ["You don't have permission to place scenery."]);
  assert.equal(game.clients[0].sent.length, 0);
});

test("the server refuses bad requests", () => {
  const valid = { tiles: [1, 1], density: 10, objects: [] };
  const requests = [
    [1, valid, "No permission to change scenery."],
    [0, undefined, "Invalid request."],
    [0, {}, "Invalid request."],
    [0, { ...valid, tiles: [1] }, "Invalid request."],
    [0, { ...valid, tiles: [1, 999] }, "Invalid request."],
    [0, { ...valid, tiles: [1, 1.5] }, "Invalid request."],
    [0, { ...valid, density: "10" }, "Invalid request."],
    [0, { ...valid, objects: [null] }, "Invalid request."]
  ];
  for (const [player, args, message] of requests) {
    const server = new Game({ mode: "server", headless: true });
    server.receive([{ name: "forestforge.fill", args, player }]);
    server.tick();
    assert.deepEqual(server.refusedActions, [message], JSON.stringify(args));
  }
});

test("every colour reaches the other players", () => {
  const palettes = [palette("AAA", sceneryDesc(threeColours, { primaryColour: 5, secondaryColour: 6, tertiaryColour: 7 }))];
  const game = new NetworkGame({ palettes });
  for (const act of [client => client.apply(), client => client.startSculpting().drag([[2, 2]], { afterMove() { } })]) {
    const before = game.server.placed.length;
    act(game.clients[0]);
    game.tick();
    const placed = game.server.placed.slice(before);
    assert.ok(placed.length > 0);
    assert.ok(placed.every(p => p.primaryColour === 5 && p.secondaryColour === 6 && p.tertiaryColour === 7));
  }
  game.assertInSync();
});
