import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { MolFieldGroup } from "../../../../design-system/molecules/field-group/mol-field-group.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import type { EntrySectionDetail } from "../../../../design-system/organisms/entry-section/org-entry-section.tsx";
import { OrgEntrySection } from "../../../../design-system/organisms/entry-section/org-entry-section.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { notfallkontakteMessages } from "../messages/notfallkontakte-messages";

/**
 * One value of a contact that is given: a phone number or e-mail address
 * with its link, or the comment.
 */
export type ContactDetail =
  | { readonly kind: "phone"; readonly value: string; readonly href: string }
  | { readonly kind: "email"; readonly value: string; readonly href: string }
  | { readonly kind: "comment"; readonly value: string };

/**
 * A contact in the side panel: its fields as entered, and whether its
 * name is marked as missing.
 */
export type ContactRow = {
  readonly key: string;
  readonly name: string;
  readonly phone: string;
  readonly email: string;
  readonly comment: string;
  readonly isNameMissing: boolean;
};

/**
 * A field of a contact in the side panel.
 */
export type ContactField = "name" | "phone" | "email" | "comment";

/**
 * Why the last save failed, if it did.
 */
export type ContactsProblem =
  | "none"
  | "nameMissing"
  | "tooLong"
  | "emailMalformed"
  | "unknownContact"
  | "unknownMember"
  | "tooManyContacts"
  | "failed";

/**
 * What the emergency contacts section shows: the section, hidden when the
 * caller may not see it, the side panel that edits the contacts, and the
 * toast of the last save, which stays after the panel closed.
 */
export type ContactsSectionState = {
  readonly section:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "hidden" }
    | {
        readonly kind: "loaded";
        readonly contacts: readonly {
          readonly id: string;
          readonly name: string;
          readonly details: readonly ContactDetail[];
        }[];
        readonly isEditable: boolean;
      };
  readonly dialog:
    | { readonly kind: "closed" }
    | {
        readonly kind: "open";
        readonly contacts: readonly ContactRow[];
        readonly problem: ContactsProblem;
        readonly submitState: ButtonState;
        /** Disabled once the most contacts are there. */
        readonly addState: ButtonState;
      };
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "saved"; readonly key: number };
};

type Messages = (typeof notfallkontakteMessages)["de-DE"];

type Props = {
  state: ContactsSectionState;
  onEdit: () => void;
  onChange: (key: string, field: ContactField, value: string) => void;
  onAdd: () => void;
  onRemove: (key: string) => void;
  onSubmit: () => void;
  onClose: () => void;
};

/**
 * The member's emergency contacts on the profile page, with call and mail
 * links, and the side panel that changes them.
 */
export function ContactsSectionView(props: Props): ReactElement {
  const messages = useMessages(notfallkontakteMessages);
  return (
    <TemplateEmbedded
      content={section(props, messages)}
      overlay={dialog(props, messages)}
      toast={<AtomToast state={toastState(props.state.toast, messages)} />}
    />
  );
}

function section(props: Props, messages: Messages): ReactNode {
  const state = props.state.section;
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.section.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.section.loadFailed} />;
    case "hidden":
      return null;
    case "loaded":
      return (
        <OrgEntrySection
          title={messages.section.title}
          emptyText={messages.section.empty}
          entries={state.contacts.map((contact) => ({
            id: contact.id,
            title: contact.name,
            details: contact.details.map((entry) => detail(entry, messages)),
          }))}
          action={action(state.isEditable, props, messages)}
        />
      );
  }
}

function detail(entry: ContactDetail, messages: Messages): EntrySectionDetail {
  switch (entry.kind) {
    case "phone":
      return {
        label: messages.section.phone,
        value: entry.value,
        href: entry.href,
      };
    case "email":
      return {
        label: messages.section.email,
        value: entry.value,
        href: entry.href,
      };
    case "comment":
      return { label: messages.section.comment, value: entry.value };
  }
}

function action(
  isEditable: boolean,
  props: Props,
  messages: Messages,
): { label: string; onPress: () => void } | undefined {
  switch (isEditable) {
    case false:
      return undefined;
    case true:
      return { label: messages.section.edit, onPress: props.onEdit };
  }
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state.dialog;
  switch (state.kind) {
    case "closed":
      return null;
    case "open":
      return (
        <OrgEditDialog
          isOpen={true}
          title={messages.dialog.title}
          description={messages.dialog.description}
          presentation="side-panel"
          notice={notice(state.problem, messages)}
          fields={
            <>
              {state.contacts.map((contact, index) => (
                <MolFieldGroup
                  key={contact.key}
                  title={messages.dialog.contact(index + 1)}
                  removeAction={{
                    label: messages.dialog.remove,
                    onPress: () => props.onRemove(contact.key),
                  }}
                  fields={fields(contact, props, messages)}
                />
              ))}
              <AtomButton
                label={messages.dialog.add}
                appearance="secondary"
                state={state.addState}
                onPress={props.onAdd}
              />
            </>
          }
          submitLabel={messages.dialog.save}
          cancelLabel={messages.dialog.cancel}
          submitState={state.submitState}
          onSubmit={props.onSubmit}
          onClose={props.onClose}
        />
      );
  }
}

function fields(
  contact: ContactRow,
  props: Props,
  messages: Messages,
): ReactNode {
  const change =
    (field: ContactField) =>
    (value: string): void =>
      props.onChange(contact.key, field, value);
  return (
    <>
      <MolTextField
        label={messages.dialog.name}
        value={contact.name}
        isRequired={true}
        autoComplete="off"
        error={nameError(contact.isNameMissing, messages)}
        onChange={change("name")}
      />
      <MolTextField
        label={messages.dialog.phone}
        value={contact.phone}
        autoComplete="off"
        onChange={change("phone")}
      />
      <MolTextField
        label={messages.dialog.email}
        value={contact.email}
        type="email"
        autoComplete="off"
        onChange={change("email")}
      />
      <MolTextField
        label={messages.dialog.comment}
        value={contact.comment}
        isMultiline={true}
        onChange={change("comment")}
      />
    </>
  );
}

function nameError(
  isNameMissing: boolean,
  messages: Messages,
): string | undefined {
  switch (isNameMissing) {
    case false:
      return undefined;
    case true:
      return messages.dialog.nameMissing;
  }
}

function notice(problem: ContactsProblem, messages: Messages): ReactNode {
  switch (problem) {
    case "none":
      return null;
    case "nameMissing":
      return <MolNotice tone="danger" text={messages.dialog.nameNotice} />;
    case "tooLong":
    case "emailMalformed":
    case "unknownContact":
    case "unknownMember":
    case "tooManyContacts":
    case "failed":
      return <MolNotice tone="danger" text={messages.dialog[problem]} />;
  }
}

function toastState(
  toast: ContactsSectionState["toast"],
  messages: Messages,
): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "saved":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.saved,
      };
  }
}
