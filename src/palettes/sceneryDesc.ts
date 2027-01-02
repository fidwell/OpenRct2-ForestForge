import { Colour } from "openrct2-flexui";

// The highest values that a palette can have
export const maxWeight = 9;
export const maxVerticalOffset = 9;

interface SceneryOptions {
  readonly primaryColour?: Colour;
  readonly secondaryColour?: Colour;
  readonly tertiaryColour?: Colour;
  readonly verticalOffset?: number;
}

export default class SceneryDesc {
  readonly primaryColour: Colour;
  readonly secondaryColour: Colour;
  readonly tertiaryColour: Colour;
  readonly verticalOffset: number;

  constructor(readonly identifier: string, readonly weight: number, options: SceneryOptions = {}) {
    this.primaryColour = options.primaryColour ?? Colour.BordeauxRed;
    this.secondaryColour = options.secondaryColour ?? Colour.Black;
    this.tertiaryColour = options.tertiaryColour ?? Colour.Black;
    this.verticalOffset = options.verticalOffset ?? 0;
  }
}
