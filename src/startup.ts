import { tabwindow } from "openrct2-flexui";
import { registerFillAction } from "./actions/fillAction";
import { registerSculptActions } from "./actions/sculptAction";
import { PaletteSelectionModel } from "./ui/paletteSelection";
import { ForestTab } from "./ui/tabs/forestTab";
import { PaletteTab } from "./ui/tabs/paletteTab";
import { SampleTab } from "./ui/tabs/sampleTab";

let isWindowOpen = false;
let windowHandle: ReturnType<typeof pluginWindow.open> | undefined;

const paletteSelection = new PaletteSelectionModel();
const forestTab = new ForestTab(paletteSelection);
const paletteTab = new PaletteTab(paletteSelection, () => forestTab.cancelActiveTool());
const sampleTab = new SampleTab((name, objects) => paletteTab.addPalette(name, objects));
const tabs = [forestTab, paletteTab, sampleTab];

const pluginWindow = tabwindow({
  title: "Forest Forge",
  width: 220,
  height: "auto", // Fits the content of the tab
  tabs: tabs.map(t => t.asTab()),
  onClose: () => {
    isWindowOpen = false;
    windowHandle = undefined;
    forestTab.cancelActiveTool();
    paletteTab.cancelPendingActions();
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
