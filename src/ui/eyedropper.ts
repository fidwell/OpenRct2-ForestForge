import { MapUtilities } from "../helpers/mapUtilities";
import { hasPrimaryColour, hasSecondaryColour, hasTertiaryColour } from "../helpers/sceneryColours";
import SceneryDesc from "../palettes/sceneryDesc";

const toolId = "forest-forge-picker";

/**
 * Lets the player pick a small scenery object from the map.
 * @param onPick Called with the object, including its colours. The eyedropper stops after this.
 * @param onStop Called whenever the eyedropper stops, also when nothing was picked.
 */
export function startEyedropper(onPick: (picked: SceneryDesc) => void, onStop: () => void): void {
  ui.activateTool({
    id: toolId,
    cursor: "cross_hair",
    filter: ["scenery"], // Only small scenery
    onFinish: onStop,
    onDown: args => {
      const picked = findScenery(args);
      if (picked) {
        onPick(picked);
        stopEyedropper();
      } else {
        ui.showError("ForestForge", "That isn't a small scenery object.");
      }
    }
  });
}

export function stopEyedropper(): void {
  if (ui.tool?.id === toolId)
    ui.tool.cancel();
}

function findScenery(args: ToolEventArgs): SceneryDesc | undefined {
  if (!args.mapCoords || args.tileElementIndex === undefined)
    return undefined;
  const { x, y } = MapUtilities.toTileCoords(args.mapCoords);
  const element = map.getTile(x, y).elements[args.tileElementIndex];
  if (element?.type !== "small_scenery")
    return undefined;
  const object = objectManager.getObject("small_scenery", element.object);
  if (!object)
    return undefined;

  return new SceneryDesc(object.identifier, 1, {
    primaryColour: hasPrimaryColour(object) ? element.primaryColour : undefined,
    secondaryColour: hasSecondaryColour(object) ? element.secondaryColour : undefined,
    tertiaryColour: hasTertiaryColour(object) ? element.tertiaryColour : undefined
  });
}
