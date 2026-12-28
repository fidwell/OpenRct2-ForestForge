type PlacementCheat = "disableClearanceChecks" | "disableSupportLimits";

// Mirrors CheatType in OpenRCT2 (src/openrct2/Cheats.h)
const cheatTypes: Record<PlacementCheat, number> = {
  disableClearanceChecks: 1,
  disableSupportLimits: 2
};

/**
 * Runs the callback with the cheats needed for dense scenery turned on, then turns off the ones
 * that were off before. Only call this while executing a game action.
 *
 * When hosting, placements made in the callback are queued and run after it returns. The cheats are
 * therefore also switched by game actions, which stay in order with the placements in that queue.
 */
export function withPlacementCheats(callback: () => void): void {
  // The server sends both the placements and the cheat changes to the clients
  if (network.mode === "client") {
    callback();
    return;
  }

  const changed = (Object.keys(cheatTypes) as PlacementCheat[]).filter(cheat => !cheats[cheat]);
  try {
    for (const cheat of changed) {
      setCheat(cheat, true);
      cheats[cheat] = true; // Applies right away, for the queries made in the callback
    }
    callback();
  } finally {
    for (const cheat of changed) {
      cheats[cheat] = false;
      setCheat(cheat, false);
    }
  }
}

function setCheat(cheat: PlacementCheat, enabled: boolean): void {
  context.executeAction("cheatset", { type: cheatTypes[cheat], param1: enabled ? 1 : 0, param2: 0 });
}
