export default function showRenamer(initial: string, callback: (result: string) => void): void {
  ui.showTextInput({
    title: "Palette name",
    description: "Enter a name for this palette:",
    initialValue: initial,
    callback: text => {
      const name = text.trim();
      if (name) {
        callback(name);
      }
    }
  });
}
