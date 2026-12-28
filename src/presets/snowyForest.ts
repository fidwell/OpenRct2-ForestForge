import { Colour } from "openrct2-flexui";
import Palette from "../palettes/Palette";
import SceneryDesc from "../palettes/sceneryDesc";

export const snowyForest = new Palette("Snowy forest", <SceneryDesc[]>[
  new SceneryDesc("rct2.scenery_small.tnss", 1),
  new SceneryDesc("rct2.scenery_small.tnss", 1, { verticalOffset: 4 }),
  new SceneryDesc("rct2.scenery_small.tnss", 1, { verticalOffset: 5 }),
  new SceneryDesc("rct2.scenery_small.tnss", 1, { verticalOffset: 6 }),
  new SceneryDesc("rct2.scenery_small.trfs", 1),
  new SceneryDesc("rct2.scenery_small.trfs", 1, { verticalOffset: 4 }),
  new SceneryDesc("rct2.scenery_small.trfs", 1, { verticalOffset: 5 }),
  new SceneryDesc("rct2.scenery_small.trfs", 1, { verticalOffset: 6 }),
  new SceneryDesc("rct2.scenery_small.tcfs", 1),
  new SceneryDesc("rct2.scenery_small.tcfs", 1, { verticalOffset: 4 }),
  new SceneryDesc("rct2.scenery_small.tcfs", 1, { verticalOffset: 5 }),
  new SceneryDesc("rct2.scenery_small.tcfs", 1, { verticalOffset: 6 }),
  new SceneryDesc("rct2.scenery_small.trf3", 1),
  new SceneryDesc("rct2.scenery_small.tns", 1, { verticalOffset: 6 }),
  new SceneryDesc("rct2.scenery_small.tns", 1, { verticalOffset: 7 }),
  new SceneryDesc("rct2.scenery_small.tns", 2, { verticalOffset: 8 }),
  new SceneryDesc("rct2ww.scenery_small.japsnotr", 1),
  new SceneryDesc("rct2.scenery_small.tsh1", 7),
  new SceneryDesc("rct2.scenery_small.tsh4", 4),
  new SceneryDesc("rct2.scenery_small.tg19", 5, { primaryColour: Colour.GrassGreenDark }),
  new SceneryDesc("rct2.scenery_small.tg19", 5, { primaryColour: Colour.White }),
  new SceneryDesc("rct2.scenery_small.tg19", 3, { primaryColour: Colour.IcyBlue }),
  new SceneryDesc("rct2.scenery_small.tg19", 3, { primaryColour: Colour.Invisible })
]);
