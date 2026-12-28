import Palette from "../palettes/Palette";

/** The small scenery objects loaded in the current park, by identifier. */
export function loadedScenery(): Map<string, SmallSceneryObject> {
  return new Map(objectManager.getAllObjects("small_scenery").map(o => [o.identifier, o]));
}

/** Describes how many of the palette's objects can't be placed in this park, or returns "" if all can. */
export function describeMissing(palette: Palette | undefined, loaded = loadedScenery()): string {
  // Palettes can use the same object several times, such as in different colours
  const identifiers = [...new Set(palette?.objects.map(o => o.identifier))];
  const missing = identifiers.filter(i => !loaded.has(i)).length;
  return missing === 0 ? "" : `${missing} of ${identifiers.length} objects not in this park`;
}
