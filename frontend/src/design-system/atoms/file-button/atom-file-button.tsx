import type { ReactElement } from "react";
import { button, input } from "./atom-file-button.css.ts";

/**
 * A button that opens the file picker for one image, such as a photo,
 * and reports the chosen file. It is labelled like any button.
 */
export function AtomFileButton(props: {
  label: string;
  onSelect: (file: File) => void;
}): ReactElement {
  return (
    <label className={button}>
      <input
        className={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file !== undefined) {
            props.onSelect(file);
          }
          // Lets the same file be chosen again after an error.
          event.currentTarget.value = "";
        }}
      />
      {props.label}
    </label>
  );
}
