import { Colour } from "openrct2-flexui";
import Palette from "./palette";
import { PaletteType } from "./paletteType";
import SceneryDesc, { maxVerticalOffset, maxWeight } from "./sceneryDesc";

// A palette as text that players can share, for example:
//   ForestForge(My%20palette;rct2/tcf,3;rct2/tg19,4,0,37)
// It is short, since the game's text window only fits 4096 characters. It has no spaces or braces,
// which could be changed or hidden along the way, and the last bracket shows that nothing is missing.
const format = /^ForestForge\(([^;]+)((?:;[^;]+)*)\)$/;
const identifierPart = ".scenery_small."; // In almost every identifier, so it is shortened

const defaults = new SceneryDesc("", 1);

export function paletteToText(palette: Palette): string {
  return `ForestForge(${[encodeURIComponent(palette.name), ...palette.objects.map(objectToText)].join(";")})`;
}

/** Returns undefined if the text isn't a complete and valid palette. */
export function paletteFromText(text: string): Palette | undefined {
  const match = format.exec(text.replace(/\s/g, "")); // Line breaks may have been added
  if (!match)
    return undefined;

  try {
    const name = decodeURIComponent(match[1]).trim();
    const objects = match[2].split(";").slice(1).map(objectFromText);
    return name && objects.every((o): o is SceneryDesc => o !== undefined)
      ? new Palette(name, objects, PaletteType.Custom)
      : undefined;
  } catch {
    return undefined; // Not valid URI encoding
  }
}

function objectToText(desc: SceneryDesc): string {
  const numbers = optionalNumbers(desc);
  const defaultNumbers = optionalNumbers(defaults);
  while (numbers.length > 0 && numbers[numbers.length - 1] === defaultNumbers[numbers.length - 1]) {
    numbers.pop();
  }
  const identifier = encodeURIComponent(desc.identifier).replace(identifierPart, "/");
  return [identifier, desc.weight, ...numbers].join(",");
}

/** The numbers that are left out at the end if they have their default value. */
function optionalNumbers(desc: SceneryDesc): number[] {
  return [desc.verticalOffset, desc.primaryColour, desc.secondaryColour, desc.tertiaryColour];
}

function objectFromText(text: string): SceneryDesc | undefined {
  const [identifier, ...numbers] = text.split(",");
  if (!identifier || numbers.length < 1 || numbers.length > 5 || !numbers.every(n => /^\d+$/.test(n)))
    return undefined;

  const [weight, verticalOffset, primaryColour, secondaryColour, tertiaryColour] = numbers.map(Number);
  const desc = new SceneryDesc(decodeURIComponent(identifier.replace("/", identifierPart)), weight,
    { verticalOffset, primaryColour, secondaryColour, tertiaryColour });
  const isValid = weight >= 1 && weight <= maxWeight
    && desc.verticalOffset <= maxVerticalOffset
    && [desc.primaryColour, desc.secondaryColour, desc.tertiaryColour].every(c => c <= Colour.Void);
  return isValid ? desc : undefined;
}
