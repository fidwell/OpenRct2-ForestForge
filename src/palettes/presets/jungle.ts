import { Colour } from "openrct2-flexui";
import Palette from "../palette";
import SceneryDesc from "../sceneryDesc";

export const jungle = new Palette("Jungle", <SceneryDesc[]>[
  new SceneryDesc("rct2.scenery_small.tjt1", 3),
  new SceneryDesc("rct2.scenery_small.tjt2", 2),
  new SceneryDesc("rct2.scenery_small.tjt3", 2),
  new SceneryDesc("rct2.scenery_small.tjt4", 3),
  new SceneryDesc("rct2.scenery_small.tjt5", 2),
  new SceneryDesc("rct2.scenery_small.tjt6", 4),
  new SceneryDesc("rct2.scenery_small.fern1", 4),
  new SceneryDesc("rct2.scenery_small.tjb1", 4),
  new SceneryDesc("rct2.scenery_small.tjb2", 5),
  new SceneryDesc("rct2.scenery_small.tjb3", 3),
  new SceneryDesc("rct2.scenery_small.tjb4", 4),
  new SceneryDesc("rct2.scenery_small.tsh1", 6),
  new SceneryDesc("rct2.scenery_small.tsh4", 6),
  new SceneryDesc("rct2.scenery_small.tg19", 4, { primaryColour: Colour.GrassGreenDark }),
  new SceneryDesc("rct2.scenery_small.tg19", 3, { primaryColour: Colour.Invisible })
]);
