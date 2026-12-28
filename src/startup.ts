import { tabwindow } from "openrct2-flexui";
import { registerFillAction } from "./services/fillAction";
import { registerSculptActions } from "./services/sculptAction";
import { PaletteList } from "./ui/paletteList";
import { PaletteSelectionModel } from "./ui/paletteSelection";
import { SampleTab } from "./ui/sampleTab";
import { ToolActivator } from "./ui/toolActivator";

let isWindowOpen = false;
let windowHandle: ReturnType<typeof pluginWindow.open> | undefined;

const paletteSelection = new PaletteSelectionModel();
const toolActivator = new ToolActivator(paletteSelection);
const paletteList = new PaletteList(paletteSelection, () => toolActivator.cancelActiveTool());
const sampleTab = new SampleTab((name, objects) => paletteList.addPalette(name, objects));
const tabs = [toolActivator, paletteList, sampleTab];

const pluginWindow = tabwindow({
  title: "Forest Forge",
  width: 220,
  height: "auto", // Fits the content of the tab
  tabs: tabs.map(t => t.asTab()),
  onClose: () => {
    isWindowOpen = false;
    windowHandle = undefined;
    toolActivator.cancelActiveTool();
    paletteList.cancelPendingActions();
    sampleTab.cancelActiveTool();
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
