import { clamp } from "../helpers/mathUtilities";
import { usedColours } from "../helpers/sceneryColours";
import { groundHeight } from "../helpers/slopeUtilities";
import SceneryDesc from "../palettes/sceneryDesc";
import { isFullTile } from "./placement";

// The highest values that the palette editor allows
const maxWeight = 9;
const maxVerticalOffset = 9;

interface Sample {
  readonly desc: SceneryDesc;
  readonly isFullTile: boolean;
  count: number;
}

export interface SampleResult {
  /** One entry for each different object, colour and depth, most common first. */
  readonly objects: SceneryDesc[];
  /** The number of objects on the map that these are based on. */
  readonly total: number;
}

/** Describes the small scenery on the tiles, so that a palette of it creates a similar forest. */
export function sampleScenery(tiles: CoordsXY[]): SampleResult {
  const samples = new Map<string, Sample>();
  let total = 0;

  for (const { x, y } of tiles) {
    const elements = map.getTile(x, y).elements;
    const surface = elements.find((e): e is SurfaceElement => e.type === "surface");
    if (!surface)
      continue;

    for (const element of elements) {
      if (element.type !== "small_scenery" || element.isGhost || element.isHidden)
        continue;
      const object = objectManager.getObject("small_scenery", element.object);
      if (!object)
        continue;

      // The reverse of how objects are placed
      const isFull = isFullTile(object);
      const depth = groundHeight(surface.baseHeight, surface.slope, isFull ? undefined : element.quadrant) - element.baseHeight;
      if (depth * 8 >= object.height)
        continue; // Entirely underground, so the player can't see it

      total++;
      const desc = new SceneryDesc(object.identifier, 1, {
        ...usedColours(element, object),
        verticalOffset: clamp(depth, 0, maxVerticalOffset)
      });
      const key = JSON.stringify(desc);
      const sample = samples.get(key);
      if (sample)
        sample.count++;
      else
        samples.set(key, { desc, isFullTile: isFull, count: 1 });
    }
  }

  const all = [...samples.values()];
  // Full-tile and smaller objects are picked separately, so their weights are only compared with their own kind
  const weighted = [...withWeights(all.filter(s => s.isFullTile)), ...withWeights(all.filter(s => !s.isFullTile))];
  return { objects: weighted.sort((a, b) => b.weight - a.weight), total };
}

function withWeights(samples: Sample[]): SceneryDesc[] {
  const mostCommon = Math.max(...samples.map(s => s.count));
  const scale = Math.min(1, maxWeight / mostCommon);
  const weights = samples.map(s => Math.max(1, Math.round(s.count * scale)));
  const divisor = weights.reduce(greatestCommonDivisor, 0); // For example, 2 and 4 become 1 and 2
  return samples.map((s, i) => new SceneryDesc(s.desc.identifier, weights[i] / divisor, s.desc));
}

function greatestCommonDivisor(a: number, b: number): number {
  return b === 0 ? a : greatestCommonDivisor(b, a % b);
}
