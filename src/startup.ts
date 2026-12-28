import { tabwindow } from "openrct2-flexui";
import { registerFillAction } from "./services/fillAction";
import { registerSculptActions } from "./services/sculptAction";
import { PaletteList } from "./ui/paletteList";
import { PaletteSelectionModel } from "./ui/paletteSelection";
import { ToolActivator } from "./ui/toolActivator";

let isWindowOpen = false;
let windowHandle: ReturnType<typeof pluginWindow.open> | undefined;

const paletteSelection = new PaletteSelectionModel();
const toolActivator = new ToolActivator(paletteSelection);
const paletteList = new PaletteList(paletteSelection, () => toolActivator.cancelActiveTool());
const tabs = [toolActivator, paletteList];

const pluginWindow = tabwindow({
  title: "Forest Forge",
  width: tabs[0].width,
  height: tabs[0].height,
  tabs: tabs.map(t => t.asTab()),
  onClose: () => {
    isWindowOpen = false;
    windowHandle = undefined;
    toolActivator.cancelActiveTool();
    paletteList.cancelPendingActions();
  }
});

export function startup() {
  // Needed on every machine in a network game, including headless servers
  registerFillAction();
  registerSculptActions();

  if (typeof ui !== "undefined") {
    ui.registerMenuItem("Forest Forge", () => {
      if (isWindowOpen && windowHandle) {
        windowHandle.focus();
      } else {
        windowHandle = pluginWindow.open();
        isWindowOpen = true;
      }
    });
  }
}
