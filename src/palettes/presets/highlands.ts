import { Colour } from "openrct2-flexui";
import Palette from "../palette";
import SceneryDesc from "../sceneryDesc";

export const highlands = new Palette("Highlands", <SceneryDesc[]>[
  new SceneryDesc("rct2.scenery_small.tsp", 4),
  new SceneryDesc("rct2.scenery_small.tsp", 3, { verticalOffset: 5 }),
  new SceneryDesc("rct2.scenery_small.tsb", 3),
  new SceneryDesc("rct2.scenery_small.tmbj", 3),
  new SceneryDesc("rct2.scenery_small.tcj", 3),
  new SceneryDesc("rct2.scenery_small.tsh0", 3),
  new SceneryDesc("rct2.scenery_small.tsh1", 3),
  new SceneryDesc("rct2.scenery_small.tsh4", 4),
  new SceneryDesc("rct2.scenery_small.tg19", 6, { primaryColour: Colour.DullPurpleLight }),
  new SceneryDesc("rct2.scenery_small.tg19", 3, { primaryColour: Colour.DarkPurple }),
  new SceneryDesc("rct2.scenery_small.tg19", 2, { primaryColour: Colour.DullBrownLight }),
  new SceneryDesc("rct2.scenery_small.tg19", 3, { primaryColour: Colour.Invisible })
]);
