import assert from "node:assert/strict";
import { test } from "node:test";
import { Game, NetworkGame } from "./harness.js";

const combinations = [false, true].flatMap(a => [false, true].map(b => ({ disableClearanceChecks: a, disableSupportLimits: b })));

for (const cheats of combinations) {
  const name = `clearance ${cheats.disableClearanceChecks ? "on" : "off"}, support ${cheats.disableSupportLimits ? "on" : "off"}`;

  for (const isPaused of [false, true]) {
    test(`uses the cheats and restores them: ${name}${isPaused ? ", building while paused" : ""}`, () => {
      const game = new Game();
      Object.assign(game.cheats, cheats);
      game.isPaused = game.canBuildWhilePaused = isPaused;
      game.apply().tick();
      assert.ok(game.placed.length > 100);
      assert.equal(game.refusedPlacements, 0);
      assert.deepEqual(game.cheats, cheats);
    });
  }

  test(`restores the cheats when two players apply on the same tick: ${name}`, () => {
    const game = new NetworkGame();
    for (const machine of game.all)
      Object.assign(machine.cheats, cheats);
    game.server.apply({ from: 1, to: 6 });
    game.clients[0].apply({ from: 8, to: 13 });
    game.tick();
    assert.ok(game.server.placed.some(p => p.x < 7 * 32) && game.server.placed.some(p => p.x > 7 * 32));
    assert.equal(game.server.refusedPlacements, 0);
    assert.deepEqual(game.server.cheats, cheats);
    game.assertInSync();
  });
}

test("restores the cheats if the fill fails partway", () => {
  const game = new Game();
  game.apply();
  Object.defineProperty(game, "availableObjects", { get() { throw new Error("test failure"); } });
  assert.throws(() => game.tick(), /test failure/);
  game.tick();
  assert.deepEqual(game.cheats, { disableClearanceChecks: false, disableSupportLimits: false });
});
