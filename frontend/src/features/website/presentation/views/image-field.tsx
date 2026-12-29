import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { MolCheckboxField } from "../../../../design-system/molecules/checkbox-field/mol-checkbox-field.tsx";
import { MolFieldGroup } from "../../../../design-system/molecules/field-group/mol-field-group.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgImageGrid } from "../../../../design-system/organisms/image-grid/org-image-grid.tsx";
import { websiteMessages } from "../messages/website-messages";
import type {
  EditorImage,
  FieldError,
  FieldResources,
  ImageControl,
} from "./editor-field";
import { FieldNotices } from "./field-notices";

type Messages = (typeof websiteMessages)["de-DE"];

/**
 * An uploaded image, chosen in the image picker, with the alternative
 * text it needs unless it is decorative.
 */
export function ImageField(props: {
  label: string;
  image: ImageControl;
  error: FieldError;
  onPick: FieldResources["onPickImage"];
  onChange: (image: EditorImage) => void;
}): ReactElement {
  const messages = useMessages(websiteMessages);
  const { imageId, alt, isDecorative, preview, maxLength } = props.image;
  const change = (changes: Partial<EditorImage>) =>
    props.onChange({ kind: "image", imageId, alt, isDecorative, ...changes });
  const onPick = () => props.onPick((chosen) => change({ imageId: chosen }));
  const pick = (label: string) => (
    <AtomButton label={label} appearance="secondary" onPress={onPick} />
  );
  // A grid of one, as a preview on its own would fill the whole width.
  const tile = (src: string) => (
    <OrgImageGrid
      label={props.label}
      emptyText={messages.image.none}
      groups={[
        {
          id: props.label,
          images: [{ id: src, src, openLabel: messages.image.press }],
        },
      ]}
      onOpen={onPick}
    />
  );
  const notices = <FieldNotices texts={imageErrors(props.error, messages)} />;
  const decorative = (
    <MolCheckboxField
      label={messages.image.decorative}
      hint={messages.image.decorativeHint}
      isSelected={isDecorative}
      onChange={(selected) => change({ isDecorative: selected })}
    />
  );
  const removeAction = {
    label: messages.image.remove,
    // Another image needs its own description.
    onPress: () => change({ imageId: null, alt: "", isDecorative: false }),
  };
  switch (preview.kind) {
    case "none":
      return (
        <MolFieldGroup
          title={props.label}
          fields={
            <>
              {notices}
              <AtomText text={messages.image.none} font="body" color="muted" />
              {pick(messages.image.choose)}
            </>
          }
        />
      );
    case "described":
      return (
        <MolFieldGroup
          title={props.label}
          removeAction={removeAction}
          fields={
            <>
              {notices}
              {tile(preview.src)}
              {pick(messages.image.replace)}
              <MolTextField
                label={messages.image.alt}
                hint={messages.image.altHint}
                value={alt}
                isRequired
                error={altError(props.error, maxLength, messages)}
                onChange={(text) => change({ alt: text })}
              />
              {decorative}
            </>
          }
        />
      );
    case "decorative":
      return (
        <MolFieldGroup
          title={props.label}
          removeAction={removeAction}
          fields={
            <>
              {notices}
              {tile(preview.src)}
              {pick(messages.image.replace)}
              {decorative}
            </>
          }
        />
      );
  }
}

/** What is wrong with the image itself, not with its description. */
function imageErrors(error: FieldError, messages: Messages): readonly string[] {
  switch (error) {
    case "required":
      return [messages.fieldErrors.imageMissing];
    case "refused":
      return [messages.fieldErrors.refused];
    case "none":
    case "too-long":
    case "out-of-range":
    case "alt-missing":
    case "label-missing":
    case "target-missing":
    case "address-invalid":
    case "too-few":
    case "too-many":
      return [];
  }
}

function altError(
  error: FieldError,
  maxLength: number,
  messages: Messages,
): string | undefined {
  switch (error) {
    case "alt-missing":
      return messages.fieldErrors.altMissing;
    case "too-long":
    case "out-of-range":
      return messages.fieldErrors.tooLong(maxLength);
    case "none":
    case "required":
    case "refused":
    case "label-missing":
    case "target-missing":
    case "address-invalid":
    case "too-few":
    case "too-many":
      return undefined;
  }
}
