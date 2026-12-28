import { Colour, graphics, store } from "openrct2-flexui";
import SceneryDesc from "../palettes/sceneryDesc";
import { hasOverlay, hasPrimaryColour, hasSecondaryColour, hasTertiaryColour } from "../scenery/sceneryColours";

/** A picture of a scenery object, in the colours that a palette gives it. */
export class ObjectPreview {
  private desc: SceneryDesc | undefined;
  private object: SmallSceneryObject | undefined;

  // The game only draws a widget again when one of its properties is set. This one has no other effect.
  private readonly redrawToggle = store<boolean>(false);

  /** Shows an object, or nothing if it isn't in this park. */
  show(desc: SceneryDesc | undefined, object: SmallSceneryObject | undefined): void {
    this.desc = desc;
    this.object = object;
    this.redrawToggle.set(!this.redrawToggle.get());
  }

  widget() {
    return graphics({
      disabled: this.redrawToggle,
      onDraw: g => this.draw(g)
    });
  }

  private draw(g: GraphicsContext): void {
    const { desc, object } = this;
    const image = object && g.getImage(object.baseImageId);
    if (!desc || !object || !image)
      return;

    // The game always recolours the images that plugins draw. Where the object doesn't use a colour,
    // these ones leave the image as it is.
    g.colour = hasPrimaryColour(object) ? desc.primaryColour : undefined;
    g.secondaryColour = hasSecondaryColour(object) ? desc.secondaryColour : Colour.BrightPink;
    g.tertiaryColour = hasTertiaryColour(object) ? desc.tertiaryColour : Colour.Yellow;

    // Centred, or showing the top if it's too tall
    const x = Math.round((g.width - image.width) / 2) - image.offset.x;
    const y = Math.max(0, Math.round((g.height - image.height) / 2)) - image.offset.y;
    g.image(object.baseImageId, x, y);
    if (hasOverlay(object))
      g.image(object.baseImageId + 4, x, y); // After the four rotations
  }
}
