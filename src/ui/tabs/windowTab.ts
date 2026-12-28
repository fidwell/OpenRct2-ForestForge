import { FlexibleLayoutContainer, tab, TabCreator } from "openrct2-flexui";

export abstract class WindowTab {
  public image: number | ImageAnimation | IconName = 0;
  public width?: number;
  public height?: number;
  public content: FlexibleLayoutContainer = [];

  public asTab(): TabCreator {
    const createTab = tab({
      image: this.image,
      width: this.width,
      height: this.height,
      content: this.content,
      onOpen: () => this.onOpen()
    });
    return (parent, output) => {
      const layoutable = createTab(parent, output);
      const open = layoutable.open;
      layoutable.open = (window, widgets) => {
        open.call(layoutable, window, widgets);
        preventResizing(window);
      };
      return layoutable;
    };
  }

  protected onOpen(): void { }
}

/**
 * FlexUI sets the minimum size before the maximum. When the new tab is larger, the game swaps the
 * two, which leaves the old size as the minimum and lets the player resize the window.
 */
function preventResizing(window: Window): void {
  window.minWidth = window.maxWidth = window.width;
  window.minHeight = window.maxHeight = window.height;
}
