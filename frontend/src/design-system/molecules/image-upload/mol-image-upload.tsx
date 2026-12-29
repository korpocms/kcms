import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import type { ButtonState } from "../../atoms/button/state/button-state.ts";
import { AtomImage } from "../../atoms/image/atom-image.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { AtomUploadButton } from "../../atoms/upload-button/atom-upload-button.tsx";
import type { UploadButtonState } from "../../atoms/upload-button/state/upload-button-state.ts";
import { frame, row } from "./mol-image-upload.css.ts";

/**
 * The button that removes the picture.
 */
export type ImageRemoval = {
  readonly label: string;
  readonly state: ButtonState;
  readonly onRemove: () => void;
};

/**
 * One small picture, such as a logo, and the button that chooses another
 * from the device. The picture shows whole in a small frame; without one,
 * emptyText says so instead. With removal, a button removes the picture.
 */
export function MolImageUpload(props: {
  picture: { readonly src: string; readonly alt: string } | undefined;
  emptyText: string;
  uploadLabel: string;
  state: UploadButtonState;
  onSelect: (file: File) => void;
  removal?: ImageRemoval | undefined;
}): ReactElement {
  return (
    <div className={row}>
      {props.picture === undefined ? (
        <AtomText text={props.emptyText} font="body-small" color="muted" />
      ) : (
        <div className={frame}>
          <AtomImage
            src={props.picture.src}
            alt={props.picture.alt}
            fit="contain"
          />
        </div>
      )}
      <AtomUploadButton
        label={props.uploadLabel}
        accept="images"
        state={props.state}
        onSelect={(files) => {
          // The picker offers one image; a second one is ignored.
          for (const file of files.slice(0, 1)) {
            props.onSelect(file);
          }
        }}
      />
      {props.removal !== undefined && (
        <AtomButton
          label={props.removal.label}
          appearance="danger"
          state={props.removal.state}
          onPress={props.removal.onRemove}
        />
      )}
    </div>
  );
}
