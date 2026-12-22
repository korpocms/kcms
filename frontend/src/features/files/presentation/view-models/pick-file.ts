/**
 * Opens the browser's file picker for one file of any kind and reports
 * the chosen one; nothing when the user cancels. It must run while the
 * user's press is handled, or the browser blocks the picker.
 */
export function pickFile(onPick: (file: File) => void): void {
  const input = document.createElement("input");
  input.type = "file";
  input.addEventListener(
    "change",
    () => {
      for (const file of [...(input.files ?? [])].slice(0, 1)) {
        onPick(file);
      }
    },
    { once: true },
  );
  input.click();
}
