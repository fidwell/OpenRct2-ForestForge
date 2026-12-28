import { button, horizontal, label, store, textbox, vertical, window } from "openrct2-flexui";

let isWindowOpen = false;
let _callback: (result: string) => any;

const nameValue = store<string>("");

const renamerWindow = window({
  title: "Palette name",
  width: 250,
  height: 80,
  position: "center",
  content: [
    vertical({
      content: [
        label({
          text: "Enter a new name for this palette:"
        }),
        textbox({
          text: nameValue,
          onChange(text) {
            nameValue.set(text);
          }
        }),
        horizontal({
          content: [
            button({
              text: "OK",
              onClick: () => {
                const name = nameValue.get().trim();
                if (!name)
                  return;

                windowHandle?.close();
                if (_callback) {
                  _callback(name);
                }
              }
            }),
            label({
              text: ""
            }),
            button({
              text: "Cancel",
              onClick: () => {
                windowHandle?.close();
              }
            })
          ]
        })
      ]
    })
  ],
  onClose: () => {
    isWindowOpen = false;
    windowHandle = undefined;
  }
});

let windowHandle: ReturnType<typeof renamerWindow.open> | undefined;

export function closeRenamer(): void {
  windowHandle?.close();
}

export default function showRenamer(initial: string, callback: (result: string) => any): void {
  _callback = callback;
  nameValue.set(initial);
  if (isWindowOpen && windowHandle) {
    windowHandle.focus();
  } else {
    windowHandle = renamerWindow.open();
    isWindowOpen = true;
  }
}
