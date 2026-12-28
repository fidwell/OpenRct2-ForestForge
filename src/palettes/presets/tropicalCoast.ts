import { Colour } from "openrct2-flexui";
import Palette from "../palette";
import SceneryDesc from "../sceneryDesc";

export const tropicalCoast = new Palette("Tropical coast", <SceneryDesc[]>[
  new SceneryDesc("rct2.scenery_small.tpm", 4),
  new SceneryDesc("rct2.scenery_small.th1", 3),
  new SceneryDesc("rct2.scenery_small.th2", 3),
  new SceneryDesc("rct2.scenery_small.tropt1", 4),
  new SceneryDesc("rct2.scenery_small.tjt5", 2),
  new SceneryDesc("rct2.scenery_small.fern1", 2),
  new SceneryDesc("rct2.scenery_small.tjb1", 4),
  new SceneryDesc("rct2.scenery_small.tjb2", 3),
  new SceneryDesc("rct2.scenery_small.tjb4", 4),
  new SceneryDesc("rct2.scenery_small.tsh0", 3),
  new SceneryDesc("rct2.scenery_small.tsh1", 3),
  new SceneryDesc("rct2.scenery_small.tg19", 2, { primaryColour: Colour.BrightPink }),
  new SceneryDesc("rct2.scenery_small.tg19", 1, { primaryColour: Colour.BrightYellow }),
  new SceneryDesc("rct2.scenery_small.tg19", 4, { primaryColour: Colour.Invisible })
]);
