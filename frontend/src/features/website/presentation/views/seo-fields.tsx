import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { MolCheckboxField } from "../../../../design-system/molecules/checkbox-field/mol-checkbox-field.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { siteMessages } from "../messages/site-messages";
import { websiteMessages } from "../messages/website-messages";
import { textError } from "./block-field";
import type {
  EditorImage,
  FieldError,
  FieldResources,
  ImageControl,
} from "./editor-field";
import { ImageField } from "./image-field";

/** A text for search engines or social networks and what is wrong with it. */
export type SeoText = {
  readonly text: string;
  readonly maxLength: number;
  readonly error: FieldError;
};

/** The names of the texts, in the order of the form. */
export type SeoTextName =
  | "searchTitle"
  | "description"
  | "socialTitle"
  | "socialDescription";

function indexingOf(isListed: boolean): SeoForm["indexing"] {
  switch (isListed) {
    case true:
      return "listed";
    case false:
      return "hidden";
  }
}

/** What a page tells search engines and social networks. */
export type SeoForm = {
  readonly texts: Readonly<Record<SeoTextName, SeoText>>;
  readonly indexing: "listed" | "hidden";
  /** The image of a shared link. */
  readonly image: ImageControl;
  readonly imageError: FieldError;
};

/**
 * The fields for search engines and shared links of a page, which are
 * saved with its next revision.
 */
export function SeoFields(props: {
  form: SeoForm;
  onTextChange: (name: SeoTextName, text: string) => void;
  onIndexingChange: (indexing: SeoForm["indexing"]) => void;
  onPickImage: FieldResources["onPickImage"];
  onImageChange: (image: EditorImage) => void;
}): ReactElement {
  const messages = useMessages(siteMessages).seo;
  const fieldMessages = useMessages(websiteMessages);
  const field = (name: SeoTextName, hint?: string) => {
    const { text, maxLength, error } = props.form.texts[name];
    return (
      <MolTextField
        label={messages[name]}
        value={text}
        hint={hint}
        error={textError(error, maxLength, fieldMessages)}
        onChange={(changed) => props.onTextChange(name, changed)}
      />
    );
  };
  return (
    <>
      <AtomText text={messages.title} font="title" element="h2" />
      {field("searchTitle", messages.searchTitleHint)}
      {field("description")}
      {field("socialTitle", messages.socialHint)}
      {field("socialDescription", messages.socialHint)}
      <ImageField
        label={messages.socialImage}
        image={props.form.image}
        error={props.form.imageError}
        onPick={props.onPickImage}
        onChange={props.onImageChange}
      />
      <MolCheckboxField
        label={messages.isIndexed}
        isSelected={props.form.indexing === "listed"}
        onChange={(isListed) => props.onIndexingChange(indexingOf(isListed))}
      />
    </>
  );
}
