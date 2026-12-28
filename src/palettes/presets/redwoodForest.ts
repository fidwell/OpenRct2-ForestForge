import { Colour } from "openrct2-flexui";
import Palette from "../palette";
import SceneryDesc from "../sceneryDesc";

export const redwoodForest = new Palette("Redwood forest", <SceneryDesc[]>[
  new SceneryDesc("rct2.scenery_small.tic", 4),
  new SceneryDesc("rct2.scenery_small.tic", 3, { verticalOffset: 5 }),
  new SceneryDesc("rct2.scenery_small.tcl", 1),
  new SceneryDesc("rct2.scenery_small.tcrp", 3),
  new SceneryDesc("rct2.scenery_small.tcf", 2),
  new SceneryDesc("rct2.scenery_small.trf", 2),
  new SceneryDesc("rct2.scenery_small.tlc", 3),
  new SceneryDesc("rct2.scenery_small.trf2", 2),
  new SceneryDesc("rct2.scenery_small.fern1", 4),
  new SceneryDesc("rct2.scenery_small.tjb2", 3),
  new SceneryDesc("rct2.scenery_small.tsh0", 4),
  new SceneryDesc("rct2.scenery_small.tsh1", 5),
  new SceneryDesc("rct2.scenery_small.tsh4", 5),
  new SceneryDesc("rct2.scenery_small.tg19", 4, { primaryColour: Colour.GrassGreenDark }),
  new SceneryDesc("rct2.scenery_small.tg19", 4, { primaryColour: Colour.Invisible })
]);
