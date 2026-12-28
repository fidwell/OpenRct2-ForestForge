import { Colour } from "openrct2-flexui";
import Palette from "../palette";
import SceneryDesc from "../sceneryDesc";

export const mediterranean = new Palette("Mediterranean", <SceneryDesc[]>[
  new SceneryDesc("rct2.scenery_small.titc", 4),
  new SceneryDesc("rct2.scenery_small.tap", 5),
  new SceneryDesc("rct2.scenery_small.tct", 3),
  new SceneryDesc("rct2.scenery_small.tcl", 1),
  new SceneryDesc("rct2.scenery_small.twp", 2),
  new SceneryDesc("rct2.scenery_small.tf2", 3),
  new SceneryDesc("rct2.scenery_small.tac", 2),
  new SceneryDesc("rct2.scenery_small.tcj", 2),
  new SceneryDesc("rct2.scenery_small.tsh0", 2),
  new SceneryDesc("rct2.scenery_small.tsh1", 4),
  new SceneryDesc("rct2.scenery_small.tsh4", 4),
  new SceneryDesc("rct2.scenery_small.tg19", 3, { primaryColour: Colour.LightPurple }),
  new SceneryDesc("rct2.scenery_small.tg19", 2, { primaryColour: Colour.OliveGreen }),
  new SceneryDesc("rct2.scenery_small.tg19", 2, { primaryColour: Colour.Invisible }),
  new SceneryDesc("rct2.scenery_small.ters", 1)
]);
