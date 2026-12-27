import { Colour } from "openrct2-flexui";
import Palette from "../palettes/Palette";
import SceneryDesc from "../palettes/sceneryDesc";

export const desert = new Palette("Desert", <SceneryDesc[]>[
  new SceneryDesc("rct2.scenery_small.tropt1", 1),
  new SceneryDesc("rct2.scenery_small.tpm", 2),
  new SceneryDesc("rct2.scenery_small.th1", 1),
  new SceneryDesc("rct2.scenery_small.th2", 1),
  new SceneryDesc("rct2.scenery_small.tjb1", 1),
  new SceneryDesc("rct2ww.scenery_small.japsnotr", 1, Colour.Invisible, 5),
  new SceneryDesc("rct2.scenery_small.tbc", 2),
  new SceneryDesc("rct2.scenery_small.tsc", 2),
  new SceneryDesc("rct2.scenery_small.tsh4", 1),
  new SceneryDesc("rct2.scenery_small.ters", 1),
  new SceneryDesc("rct2.scenery_small.terb", 1),
  new SceneryDesc("rct2.scenery_small.tg19", 1, Colour.DarkYellow),
  new SceneryDesc("rct2.scenery_small.tg19", 2, Colour.TanLight),
  new SceneryDesc("rct2.scenery_small.tg19", 2, Colour.DullBrownLight),
  new SceneryDesc("rct2.scenery_small.tg19", 3, Colour.Invisible)
]);
