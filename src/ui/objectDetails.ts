import { Colour, store } from "openrct2-flexui";
import SceneryDesc from "../palettes/sceneryDesc";
import { loadedScenery } from "../scenery/loadedScenery";
import { hasPrimaryColour, hasSecondaryColour, hasTertiaryColour } from "../scenery/sceneryColours";
import { ObjectPreview } from "./objectPreview";

/** One of the colours of an object, and its picker. */
class ColourSlot {
  readonly colour = store<Colour>(Colour.Black);
  readonly visibility = store<"visible" | "none">("none");

  constructor(
    readonly key: "primaryColour" | "secondaryColour" | "tertiaryColour",
    readonly tooltip: string,
    readonly isUsedBy: (object: SmallSceneryObject) => boolean) {
  }
}

/** The values shown for the selected object of a palette. */
export class ObjectDetails {
  readonly isDisabled = store<boolean>(true);
  readonly identifier = store<string>("");
  readonly weight = store<number>(0);
  readonly verticalOffset = store<number>(0);
  readonly colourRowVisibility = store<"visible" | "none">("none");
  readonly preview = new ObjectPreview();

  private readonly primaryColour = new ColourSlot("primaryColour", "Primary colour", hasPrimaryColour);
  private readonly secondaryColour = new ColourSlot("secondaryColour", "Secondary colour", hasSecondaryColour);
  private readonly tertiaryColour = new ColourSlot("tertiaryColour", "Tertiary colour", hasTertiaryColour);
  readonly colourSlots = [this.primaryColour, this.secondaryColour, this.tertiaryColour];

  /** Shows an object, or nothing. */
  show(desc: SceneryDesc | undefined, isReadOnly: boolean): void {
    this.isDisabled.set(!desc || isReadOnly);
    this.identifier.set(desc?.identifier ?? "");
    this.weight.set(desc?.weight ?? 0);
    this.verticalOffset.set(desc?.verticalOffset ?? 0);

    // Only show a picker for each colour that the object uses
    const object = desc ? loadedScenery().get(desc.identifier) : undefined;
    for (const slot of this.colourSlots) {
      slot.colour.set(desc?.[slot.key] ?? Colour.Black);
      slot.visibility.set(object && slot.isUsedBy(object) ? "visible" : "none");
    }
    this.colourRowVisibility.set(this.colourSlots.some(slot => slot.visibility.get() === "visible") ? "visible" : "none");
    this.preview.show(desc, object);
  }

  /** Returns the object with the player's changes. */
  toDesc(): SceneryDesc {
    return new SceneryDesc(this.identifier.get(), this.weight.get(), {
      primaryColour: this.primaryColour.colour.get(),
      secondaryColour: this.secondaryColour.colour.get(),
      tertiaryColour: this.tertiaryColour.colour.get(),
      verticalOffset: this.verticalOffset.get()
    });
  }

  /** Names the colours that an object uses. */
  describeColours(desc: SceneryDesc, object: SmallSceneryObject): string {
    return this.colourSlots
      .filter(slot => slot.isUsedBy(object))
      .map(slot => Colour[desc[slot.key]])
      .join(", ");
  }
}
