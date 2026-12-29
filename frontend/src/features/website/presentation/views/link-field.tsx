import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { MolFieldGroup } from "../../../../design-system/molecules/field-group/mol-field-group.tsx";
import { MolRadioGroup } from "../../../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { MolSearchSelect } from "../../../../design-system/molecules/search-select/mol-search-select.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { websiteMessages } from "../messages/website-messages";
import type {
  EditorLink,
  EditorLinkTarget,
  FieldError,
  LinkControl,
  LinkPage,
} from "./editor-field";
import { FieldNotices } from "./field-notices";

type Messages = (typeof websiteMessages)["de-DE"];

const EMPTY_TARGETS: Record<EditorLinkTarget["kind"], EditorLinkTarget> = {
  none: { kind: "none" },
  page: { kind: "page", pageId: null },
  address: { kind: "address", url: "" },
};

/**
 * A link: whether it leads to a page of the website or to another
 * address, that target, and the label visitors read. An optional link can
 * also lead nowhere, which leaves it out.
 */
export function LinkField(props: {
  label: string;
  link: LinkControl;
  error: FieldError;
  pages: readonly LinkPage[];
  onChange: (link: EditorLink) => void;
}): ReactElement {
  const messages = useMessages(websiteMessages);
  const { label, target, targets } = props.link;
  return (
    <MolFieldGroup
      title={props.label}
      fields={
        <>
          <FieldNotices texts={linkErrors(props.error, messages)} />
          <MolRadioGroup
            label={messages.link.target}
            value={target.kind}
            options={targets.map((kind) => ({
              value: kind,
              label: messages.link.targets[kind],
            }))}
            onChange={(chosen) => {
              for (const kind of targets.filter((kind) => kind === chosen)) {
                props.onChange({
                  kind: "link",
                  label,
                  target: EMPTY_TARGETS[kind],
                });
              }
            }}
          />
          <Target {...props} />
        </>
      }
    />
  );
}

function Target(props: {
  link: LinkControl;
  error: FieldError;
  pages: readonly LinkPage[];
  onChange: (link: EditorLink) => void;
}): ReactElement | null {
  const messages = useMessages(websiteMessages);
  const { label, target } = props.link;
  const labelField = (
    <MolTextField
      label={messages.link.label}
      hint={messages.link.labelHint}
      value={label}
      isRequired
      error={labelError(props.error, props.link.maxLength, messages)}
      onChange={(text) => props.onChange({ kind: "link", label: text, target })}
    />
  );
  switch (target.kind) {
    case "none":
      return null;
    case "page":
      return (
        <>
          <MolSearchSelect
            label={messages.link.page}
            value={pageName(props.pages, target.pageId)}
            options={props.pages.map((page) => page.name)}
            isRequired
            error={targetError(
              props.error,
              messages.fieldErrors.pageMissing,
              messages,
            )}
            onChange={(name) => {
              for (const page of props.pages.filter(
                (entry) => entry.name === name,
              )) {
                props.onChange({
                  kind: "link",
                  label,
                  target: { kind: "page", pageId: page.id },
                });
              }
            }}
          />
          {labelField}
        </>
      );
    case "address":
      return (
        <>
          <MolTextField
            label={messages.link.address}
            hint={messages.link.addressHint}
            value={target.url}
            isRequired
            error={targetError(
              props.error,
              messages.fieldErrors.required,
              messages,
            )}
            onChange={(url) =>
              props.onChange({
                kind: "link",
                label,
                target: { kind: "address", url },
              })
            }
          />
          {labelField}
        </>
      );
  }
}

/** The name of the page, empty while none is chosen or if it is gone. */
function pageName(pages: readonly LinkPage[], id: string | null): string {
  return pages
    .filter((page) => page.id === id)
    .map((page) => page.name)
    .join("");
}

function linkErrors(error: FieldError, messages: Messages): readonly string[] {
  switch (error) {
    case "required":
      return [messages.fieldErrors.linkMissing];
    case "refused":
      return [messages.fieldErrors.linkRefused];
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

function labelError(
  error: FieldError,
  maxLength: number,
  messages: Messages,
): string | undefined {
  switch (error) {
    case "label-missing":
      return messages.fieldErrors.required;
    case "too-long":
      return messages.fieldErrors.tooLong(maxLength);
    case "none":
    case "out-of-range":
    case "required":
    case "refused":
    case "alt-missing":
    case "target-missing":
    case "address-invalid":
    case "too-few":
    case "too-many":
      return undefined;
  }
}

function targetError(
  error: FieldError,
  missing: string,
  messages: Messages,
): string | undefined {
  switch (error) {
    case "target-missing":
      return missing;
    case "address-invalid":
      return messages.fieldErrors.addressInvalid;
    case "none":
    case "required":
    case "too-long":
    case "out-of-range":
    case "refused":
    case "alt-missing":
    case "label-missing":
    case "too-few":
    case "too-many":
      return undefined;
  }
}
