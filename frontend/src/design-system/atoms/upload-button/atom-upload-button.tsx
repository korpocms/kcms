import type { ReactElement } from "react";
import { base, disabled, input, roles } from "./atom-upload-button.css.ts";
import type { UploadAcceptRole } from "./roles/upload-accept-role.ts";
import type { UploadButtonRole } from "./roles/upload-button-role.ts";
import type { UploadButtonState } from "./state/upload-button-state.ts";

const ACCEPT: Record<UploadAcceptRole, string | undefined> = {
  images: "image/jpeg,image/png,image/webp",
  any: undefined,
};

/**
 * A button that opens the browser's picker and reports the chosen files:
 * one image by default, such as a photo, or with isMultiple several of
 * the kinds accept offers. It is labelled like any button and looks like
 * one, or inline like a link in running text. Disabled, it opens nothing.
 */
export function AtomUploadButton(props: {
  label: string;
  onSelect: (files: readonly File[]) => void;
  accept?: UploadAcceptRole;
  appearance?: UploadButtonRole;
  isMultiple?: boolean;
  state?: UploadButtonState;
}): ReactElement {
  const isDisabled = props.state === "disabled";
  return (
    <label
      className={`${base} ${roles[props.appearance ?? "secondary"]} ${isDisabled ? disabled : ""}`}
    >
      <input
        className={input}
        type="file"
        accept={ACCEPT[props.accept ?? "images"]}
        multiple={props.isMultiple}
        disabled={isDisabled}
        onChange={(event) => {
          const files = [...(event.currentTarget.files ?? [])];
          // Lets the same files be chosen again after an error.
          event.currentTarget.value = "";
          if (files.length > 0) {
            props.onSelect(files);
          }
        }}
      />
      {props.label}
    </label>
  );
}
