import { Colour } from "openrct2-flexui";
import Palette from "../palette";
import SceneryDesc from "../sceneryDesc";

export const pineForest = new Palette("Pine forest", <SceneryDesc[]>[
  new SceneryDesc("rct2.scenery_small.tsp", 3),
  new SceneryDesc("rct2.scenery_small.tsp", 2, { verticalOffset: 4 }),
  new SceneryDesc("rct2.scenery_small.tcrp", 3),
  new SceneryDesc("rct2.scenery_small.tcrp", 2, { verticalOffset: 4 }),
  new SceneryDesc("rct2.scenery_small.twn", 1),
  new SceneryDesc("rct2.scenery_small.twn", 1, { verticalOffset: 4 }),
  new SceneryDesc("rct2.scenery_small.tsb", 1),
  new SceneryDesc("rct2.scenery_small.tsb", 1, { verticalOffset: 8 }),
  new SceneryDesc("rct2.scenery_small.tmc", 1),
  new SceneryDesc("rct2.scenery_small.tmc", 1, { verticalOffset: 4 }),
  new SceneryDesc("rct2.scenery_small.tlp", 1),
  new SceneryDesc("rct2.scenery_small.tghc", 1),
  new SceneryDesc("rct2.scenery_small.tco", 1),
  new SceneryDesc("rct2.scenery_small.tcj", 1),
  new SceneryDesc("rct2.scenery_small.tsh0", 4),
  new SceneryDesc("rct2.scenery_small.tsh1", 7),
  new SceneryDesc("rct2.scenery_small.tsh3", 7),
  new SceneryDesc("rct2.scenery_small.tsh4", 8),
  new SceneryDesc("rct2.scenery_small.tsh5", 4),
  new SceneryDesc("rct2.scenery_small.tg19", 5, { primaryColour: Colour.GrassGreenDark }),
  new SceneryDesc("rct2.scenery_small.tg19", 4, { primaryColour: Colour.MossGreen }),
  new SceneryDesc("rct2.scenery_small.tg19", 3, { primaryColour: Colour.Invisible }),
  new SceneryDesc("rct2.scenery_small.tg19", 1, { primaryColour: Colour.DullBrownLight })
]);
