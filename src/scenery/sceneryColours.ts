// Mirrors SmallSceneryFlag in OpenRCT2 (src/openrct2/object/SmallSceneryEntry.h)
const overlayFlag = 1 << 7;
const primaryColourFlag = 1 << 10;
const secondaryColourFlag = 1 << 19;
const tertiaryColourFlag = 1 << 29;

export function hasPrimaryColour(object: SmallSceneryObject): boolean {
  return (object.flags & primaryColourFlag) !== 0;
}

/** The game only draws the secondary colour of objects that also have a primary one. */
export function hasSecondaryColour(object: SmallSceneryObject): boolean {
  return hasPrimaryColour(object) && (object.flags & secondaryColourFlag) !== 0;
}

export function hasTertiaryColour(object: SmallSceneryObject): boolean {
  return (object.flags & tertiaryColourFlag) !== 0;
}

/** Whether the object has a second image to draw on top, such as the water of a fountain. */
export function hasOverlay(object: SmallSceneryObject): boolean {
  return (object.flags & overlayFlag) !== 0;
}

/** Returns the colours of an element on the map, leaving out any that its object doesn't use. */
export function usedColours(element: SmallSceneryElement, object: SmallSceneryObject) {
  return {
    primaryColour: hasPrimaryColour(object) ? element.primaryColour : undefined,
    secondaryColour: hasSecondaryColour(object) ? element.secondaryColour : undefined,
    tertiaryColour: hasTertiaryColour(object) ? element.tertiaryColour : undefined
  };
}
