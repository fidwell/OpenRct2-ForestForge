import { tabwindow } from "openrct2-flexui";
import { PaletteList } from "./ui/paletteList";
import { ToolActivator } from "./ui/toolActivator";

let isWindowOpen = false;
let windowHandle: ReturnType<typeof pluginWindow.open> | undefined;

const tabs = [
  new ToolActivator(),
  new PaletteList()
];

const pluginWindow = tabwindow({
  title: "Forest Forge",
  width: 0,
  height: 0,
  tabs: tabs.map(t => t.asTab()),
  onClose: () => {
    isWindowOpen = false;
    windowHandle = undefined;
    ui.tool?.cancel();
  }
});

export function startup() {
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
