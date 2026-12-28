import { button, horizontal, label, store, vertical, window } from "openrct2-flexui";

let isWindowOpen = false;
let _onConfirm: (() => void) | undefined;
const message = store<string>("");

const confirmWindow = window({
  title: "Confirm delete",
  width: 260,
  height: 64,
  position: "center",
  content: [
    vertical({
      content: [
        label({ text: message }),
        horizontal({
          content: [
            button({
              height: 20,
              text: "Delete",
              onClick: () => {
                const onConfirm = _onConfirm;
                windowHandle?.close();
                onConfirm?.();
              }
            }),
            label({ text: "" }),
            button({
              height: 20,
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
    _onConfirm = undefined;
  }
});

let windowHandle: ReturnType<typeof confirmWindow.open> | undefined;

export function closeConfirm(): void {
  windowHandle?.close();
}

export default function showConfirm(messageText: string, onConfirm: () => void): void {
  _onConfirm = onConfirm;
  message.set(messageText);
  if (isWindowOpen && windowHandle) {
    windowHandle.focus();
  } else {
    windowHandle = confirmWindow.open();
    isWindowOpen = true;
  }
}
