import { Colour } from "openrct2-flexui";
import Palette from "../palette";
import SceneryDesc from "../sceneryDesc";

export const autumn = new Palette("Autumn", <SceneryDesc[]>[
  new SceneryDesc("rct2.scenery_small.tm0", 5),
  new SceneryDesc("rct2.scenery_small.tco", 4),
  new SceneryDesc("rct2.scenery_small.tas", 3),
  new SceneryDesc("rct2.scenery_small.tmc", 2),
  new SceneryDesc("rct2.scenery_small.tl1", 2),
  new SceneryDesc("rct2.scenery_small.tel", 2),
  new SceneryDesc("rct2.scenery_small.tcj", 3),
  new SceneryDesc("rct2.scenery_small.tsh0", 3),
  new SceneryDesc("rct2.scenery_small.tsh1", 2),
  new SceneryDesc("rct2.scenery_small.tsh3", 5),
  new SceneryDesc("rct2.scenery_small.tg19", 3, { primaryColour: Colour.Invisible }),
  new SceneryDesc("rct2.scenery_small.tg19", 3, { primaryColour: Colour.GrassGreenDark }),
  new SceneryDesc("rct2.scenery_small.tg19", 2, { primaryColour: Colour.MossGreen })
]);
