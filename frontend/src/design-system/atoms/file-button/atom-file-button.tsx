import type { ReactElement } from "react";
import { base, disabled, input, roles } from "./atom-file-button.css.ts";
import type { FileButtonRole } from "./roles/file-button-role.ts";

const IMAGES = "image/jpeg,image/png,image/webp";

/**
 * What a file button picks: one file, reported to onSelect, or with
 * multiple several, reported together to onSelectFiles.
 */
type Selection =
  | { multiple?: false; onSelect: (file: File) => void }
  | { multiple: true; onSelectFiles: (files: readonly File[]) => void };

/**
 * A button that opens the file picker and reports the chosen files. It is
 * labelled like any button. accept lists the allowed types as the file
 * input's accept attribute does; without it, only JPEG, PNG, and WebP
 * images can be chosen, such as for a photo. A disabled file button opens
 * no picker.
 */
export function AtomFileButton(
  props: {
    label: string;
    accept?: string;
    appearance?: FileButtonRole;
    isDisabled?: boolean;
  } & Selection,
): ReactElement {
  const isDisabled = props.isDisabled === true;
  return (
    <label
      className={`${base} ${roles[props.appearance ?? "secondary"]} ${isDisabled ? disabled : ""}`}
    >
      <input
        className={input}
        type="file"
        accept={props.accept ?? IMAGES}
        multiple={props.multiple === true}
        disabled={isDisabled}
        onChange={(event) => {
          const files = [...(event.currentTarget.files ?? [])];
          if (props.multiple === true) {
            if (files.length > 0) {
              props.onSelectFiles(files);
            }
          } else {
            const [file] = files;
            if (file !== undefined) {
              props.onSelect(file);
            }
          }
          // Lets the same file be chosen again after an error.
          event.currentTarget.value = "";
        }}
      />
      {props.label}
    </label>
  );
}
