import { Colour } from "openrct2-flexui";
import Palette from "../palettes/Palette";
import SceneryDesc from "../palettes/sceneryDesc";

export const coniferousForest = new Palette("Coniferous forest", <SceneryDesc[]>[
  new SceneryDesc("rct2.scenery_small.tns", 5),
  new SceneryDesc("rct2.scenery_small.tns", 5, { verticalOffset: 5 }),
  new SceneryDesc("rct2.scenery_small.tns", 5, { verticalOffset: 6 }),
  new SceneryDesc("rct2.scenery_small.trf", 5),
  new SceneryDesc("rct2.scenery_small.trf", 5, { verticalOffset: 4 }),
  new SceneryDesc("rct2.scenery_small.trf", 4, { verticalOffset: 5 }),
  new SceneryDesc("rct2.scenery_small.trf2", 4),
  new SceneryDesc("rct2.scenery_small.trf2", 4, { verticalOffset: 4 }),
  new SceneryDesc("rct2.scenery_small.trf2", 3, { verticalOffset: 5 }),
  new SceneryDesc("rct2.scenery_small.tmzp", 3),
  new SceneryDesc("rct2.scenery_small.tmzp", 2, { verticalOffset: 4 }),
  new SceneryDesc("rct2.scenery_small.tmzp", 2, { verticalOffset: 5 }),
  new SceneryDesc("rct2.scenery_small.tmbj", 1),
  new SceneryDesc("rct2.scenery_small.tcf", 3),
  new SceneryDesc("rct2.scenery_small.tcf", 3, { verticalOffset: 5 }),
  new SceneryDesc("rct2.scenery_small.tsh0", 4),
  new SceneryDesc("rct2.scenery_small.tsh1", 6),
  new SceneryDesc("rct2.scenery_small.tsh2", 2),
  new SceneryDesc("rct2.scenery_small.tsh3", 3),
  new SceneryDesc("rct2.scenery_small.tsh4", 7),
  new SceneryDesc("rct2.scenery_small.tg19", 8, { primaryColour: Colour.GrassGreenDark }),
  new SceneryDesc("rct2.scenery_small.tg19", 6, { primaryColour: Colour.MossGreen }),
  new SceneryDesc("rct2.scenery_small.tg19", 4, { primaryColour: Colour.DarkGreen }),
  new SceneryDesc("rct2.scenery_small.tg19", 2, { primaryColour: Colour.DarkOliveGreen }),
  new SceneryDesc("rct2.scenery_small.tg19", 1, { primaryColour: Colour.BordeauxRed })
]);
