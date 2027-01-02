import Palette from "../../palettes/palette";
import { paletteFromText, paletteToText } from "../../palettes/paletteText";

// Plugins can't use the clipboard, but the game's text window lets the player copy and paste.
const maxLength = 4096; // The most the game allows

export function showExport(palette: Palette): void {
  const text = paletteToText(palette);
  if (text.length > maxLength) {
    ui.showError("ForestForge", "This palette has too many objects to export.");
    return;
  }
  ui.showTextInput({
    title: "Export palette",
    description: "Press Ctrl+C to copy this palette:",
    initialValue: text,
    maxLength,
    callback: () => { }
  });
}

export function showImport(callback: (palette: Palette) => void): void {
  ui.showTextInput({
    title: "Import palette",
    description: "Press Ctrl+V to paste a palette:",
    maxLength,
    callback: text => {
      if (!text.trim())
        return;
      const palette = paletteFromText(text);
      if (palette) {
        callback(palette);
      } else {
        ui.showError("ForestForge", "This isn't a complete palette. Copy all of its text and try again.");
      }
    }
  });
}
