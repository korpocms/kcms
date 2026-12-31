import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToggleGroup } from "../../../../design-system/atoms/toggle-group/atom-toggle-group.tsx";
import { MolCheckboxGroup } from "../../../../design-system/molecules/checkbox-group/mol-checkbox-group.tsx";
import { MolDropZone } from "../../../../design-system/molecules/drop-zone/mol-drop-zone.tsx";
import { MolFieldGroup } from "../../../../design-system/molecules/field-group/mol-field-group.tsx";
import { MolAttachmentChip } from "../../../../design-system/molecules/attachment-chip/mol-attachment-chip.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolRadioGroup } from "../../../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { MolTitleMessage } from "../../../../design-system/molecules/title-message/mol-title-message.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgStickyAside } from "../../../../design-system/organisms/sticky-aside/org-sticky-aside.tsx";
import { TemplateFeed } from "../../../../design-system/templates/feed/template-feed.tsx";
import { circularsMessages } from "../messages/circulars-messages";

/**
 * A member status recipients can be chosen by.
 */
export type StatusOption = {
  readonly id: string;
  readonly name: string;
  readonly memberCount: number;
};

/**
 * A Verteiler the Rundbrief can go to.
 */
export type ListOption = {
  readonly id: string;
  readonly name: string;
  readonly memberCount: number;
};

/** How the recipients are chosen: "An Status" or "An einen Verteiler". */
export type RecipientMode = "statuses" | "list";

/**
 * The shown choice of recipients: several statuses, exactly one
 * Verteiler with its description, or a hint while there is no Verteiler.
 */
export type RecipientsField =
  | {
      readonly mode: "statuses";
      readonly statuses: readonly StatusOption[];
      readonly chosen: readonly string[];
    }
  | {
      readonly mode: "list";
      readonly lists: readonly ListOption[];
      readonly chosen: string | null;
      readonly chosenDescription: string | undefined;
    }
  | { readonly mode: "noLists" };

/**
 * A file attached to the Rundbrief; key stays with it while others are
 * removed.
 */
export type AttachmentEntry = {
  readonly key: string;
  readonly name: string;
  /** In bytes. */
  readonly size: number;
};

/**
 * Why the last added file was not attached, if one was not.
 */
export type AttachmentNotice =
  | { readonly kind: "none" }
  | { readonly kind: "too-many" }
  | { readonly kind: "too-large" }
  | { readonly kind: "refused"; readonly name: string };

/**
 * Why the server refused to send the Rundbrief at all.
 */
export type SendRefusal =
  | "draft-invalid"
  | "mail-not-configured"
  | "no-recipients"
  | "too-many-files"
  | "files-too-large"
  | "file-refused"
  | "sender-address-missing"
  | "unknown-list"
  | "too-large";

/**
 * The step of delivering that failed, and the mail server's reply code.
 */
export type SendFailure = {
  readonly step:
    | "connect"
    | "authenticate"
    | "sender"
    | "recipient"
    | "message"
    | "other";
  readonly smtpCode: number | null;
};

/**
 * What the last sending did: sent to everyone, with the names of those
 * skipped for lack of an address; stopped after a failed batch, with the
 * names of those who did not get it; refused; without an answer, so it
 * may have been sent; or failed.
 */
export type SendResult =
  | { readonly kind: "none" }
  | {
      readonly kind: "sent";
      readonly reachedCount: number;
      readonly skipped: readonly string[];
    }
  | {
      readonly kind: "partial";
      readonly reachedCount: number;
      readonly notReached: readonly string[];
      readonly failure: SendFailure;
      readonly retry: ButtonState;
    }
  | { readonly kind: "refused"; readonly reason: SendRefusal }
  | { readonly kind: "outcomeUnknown" }
  | { readonly kind: "failed" };

/**
 * The confirmation before sending: closed, to the chosen statuses, to
 * the chosen Verteiler, or to the rest after a failed batch.
 */
export type SendConfirmation =
  | { readonly kind: "closed" }
  | {
      readonly kind: "statuses";
      readonly count: number;
      readonly statusNames: readonly string[];
      readonly state: ButtonState;
    }
  | {
      readonly kind: "list";
      readonly count: number;
      readonly listName: string;
      readonly state: ButtonState;
    }
  | {
      readonly kind: "rest";
      readonly count: number;
      readonly state: ButtonState;
    };

/**
 * What the Rundbrief still lacks before it can be sent.
 */
export type MissingParts =
  | { readonly kind: "none" }
  | {
      readonly kind: "some";
      readonly parts: readonly ("recipients" | "subject" | "body")[];
    };

/**
 * The form of a Rundbrief: what is written, the recipients, the
 * attachments, how the mail will appear, and the last result.
 */
export type CircularForm = {
  readonly mail: "configured" | "unconfigured";
  readonly reply:
    | { readonly kind: "address"; readonly address: string }
    | { readonly kind: "missing" };
  readonly authorName: string;
  readonly recipients: RecipientsField;
  /** The members of the chosen statuses or the chosen Verteiler. */
  readonly peopleCount: number;
  readonly subject: string;
  readonly body: string;
  readonly attachments: readonly AttachmentEntry[];
  readonly maxFiles: number;
  readonly maxTotalBytes: number;
  readonly attachmentNotice: AttachmentNotice;
  /** Disabled while sending and while mail sending is not set up. */
  readonly editing: "enabled" | "disabled";
  readonly missing: MissingParts;
  readonly send: ButtonState;
  readonly result: SendResult;
  readonly confirmation: SendConfirmation;
};

/**
 * What the page shows, and whether leaving it with an unsent Rundbrief
 * is being asked about.
 */
export type CircularsState = {
  readonly content:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "loaded"; readonly form: CircularForm };
  readonly leave:
    | { readonly kind: "none" }
    | { readonly kind: "asking"; readonly reason: "draft" | "partial" };
};

const RECIPIENT_MODES: readonly RecipientMode[] = ["statuses", "list"];

type Messages = (typeof circularsMessages)["de-DE"];

type Props = {
  state: CircularsState;
  onSubjectChange: (value: string) => void;
  onBodyChange: (value: string) => void;
  onModeChange: (mode: RecipientMode) => void;
  onStatusesChange: (ids: string[]) => void;
  onListChange: (id: string) => void;
  onFiles: (files: readonly File[]) => void;
  onRemoveFile: (key: string) => void;
  onSend: () => void;
  onRetry: () => void;
  onConfirm: () => void;
  onCancel: () => void;
  onStay: () => void;
  onLeave: () => void;
};

/**
 * The page "Rundbrief" (PRD 010): subject, message, and attachments in
 * the main column, the statuses or the Verteiler it goes to, how it appears, and sending
 * beside them; the confirmation, the result, and sending the rest after
 * a failed batch.
 */
export function CircularsView(props: Props): ReactElement {
  const messages = useMessages(circularsMessages);
  const format = useFormat();
  return (
    <TemplateFeed
      header={{ title: messages.title, description: messages.description }}
      content={
        <>
          {content(props, messages, format)}
          {leaveDialog(props, messages)}
        </>
      }
    />
  );
}

function content(props: Props, messages: Messages, format: Format): ReactNode {
  const state = props.state.content;
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "loaded":
      return form(state.form, props, messages, format);
  }
}

function form(
  form: CircularForm,
  props: Props,
  messages: Messages,
  format: Format,
): ReactNode {
  const isDisabled = form.editing === "disabled";
  const size = (bytes: number): string =>
    messages.fileSize(bytes, format.number);
  return (
    <>
      {mailNotice(form, messages)}
      {result(form.result, props, messages)}
      <OrgStickyAside
        content={
          <MolFieldGroup
            title={messages.content}
            fields={
              <>
                <MolTextField
                  label={messages.subject}
                  value={form.subject}
                  isRequired={true}
                  autoComplete="off"
                  onChange={props.onSubjectChange}
                />
                <MolTextField
                  label={messages.body}
                  value={form.body}
                  isRequired={true}
                  isMultiline={true}
                  onChange={props.onBodyChange}
                />
                {form.attachments.map((attachment) => (
                  <MolAttachmentChip
                    key={attachment.key}
                    name={attachment.name}
                    size={size(attachment.size)}
                    removeLabel={messages.remove(attachment.name)}
                    onRemove={removal(form.editing, () =>
                      props.onRemoveFile(attachment.key),
                    )}
                  />
                ))}
                {attachmentNotice(form, messages, size)}
                <MolDropZone
                  text={messages.dropText}
                  pickLabel={messages.pick}
                  dropText={messages.dropping}
                  limit={messages.limit(
                    form.maxFiles,
                    size(form.maxTotalBytes),
                  )}
                  isDisabled={isDisabled}
                  onAdd={props.onFiles}
                />
              </>
            }
          />
        }
        aside={
          <MolFieldGroup
            title={messages.recipients}
            fields={
              <>
                <AtomToggleGroup
                  label={messages.recipientMode}
                  options={RECIPIENT_MODES.map((mode) => ({
                    id: mode,
                    label: messages.recipientModes[mode],
                  }))}
                  selectedId={shownMode(form.recipients)}
                  onChange={(id) => {
                    switch (id) {
                      case "statuses":
                      case "list":
                        props.onModeChange(id);
                    }
                  }}
                />
                {recipients(form, props, messages, format)}
                <AtomText
                  text={messages.people(form.peopleCount)}
                  font="label"
                  element="p"
                />
                <AtomText
                  text={messages.from(form.authorName)}
                  font="body-small"
                  color="muted"
                  element="p"
                />
                {reply(form, messages)}
                <AtomButton
                  label={messages.send}
                  appearance="primary"
                  state={form.send}
                  isFocusableWhenDisabled={true}
                  onPress={props.onSend}
                />
                {missing(form.missing, messages)}
              </>
            }
          />
        }
      />
      {confirmDialog(form, props, messages, size)}
    </>
  );
}

function recipients(
  form: CircularForm,
  props: Props,
  messages: Messages,
  format: Format,
): ReactNode {
  const field = form.recipients;
  const isDisabled = form.editing === "disabled";
  switch (field.mode) {
    case "statuses":
      return (
        <MolCheckboxGroup
          label={messages.statuses}
          options={field.statuses.map((status) => ({
            value: status.id,
            label: status.name,
            detail: format.number(status.memberCount),
          }))}
          value={field.chosen}
          isDisabled={isDisabled}
          onChange={props.onStatusesChange}
        />
      );
    case "list":
      return (
        <MolRadioGroup
          label={messages.lists}
          options={field.lists.map((list) => ({
            value: list.id,
            label: list.name,
            detail: format.number(list.memberCount),
          }))}
          value={field.chosen}
          hint={field.chosenDescription}
          isDisabled={isDisabled}
          onChange={props.onListChange}
        />
      );
    case "noLists":
      return (
        <MolTitleMessage
          title={messages.noListsTitle}
          message={messages.noListsMessage}
        />
      );
  }
}

/** The segment of the switch that belongs to what is shown. */
function shownMode(field: RecipientsField): RecipientMode {
  switch (field.mode) {
    case "statuses":
      return "statuses";
    case "list":
    case "noLists":
      return "list";
  }
}

function removal(
  editing: CircularForm["editing"],
  remove: () => void,
): (() => void) | undefined {
  switch (editing) {
    case "enabled":
      return remove;
    case "disabled":
      return undefined;
  }
}

function mailNotice(form: CircularForm, messages: Messages): ReactNode {
  switch (form.mail) {
    case "configured":
      return null;
    case "unconfigured":
      return <MolNotice tone="info" text={messages.mailUnconfigured} />;
  }
}

function reply(form: CircularForm, messages: Messages): ReactNode {
  switch (form.reply.kind) {
    case "address":
      return (
        <AtomText
          text={messages.replyTo(form.reply.address)}
          font="body-small"
          color="muted"
          element="p"
        />
      );
    case "missing":
      return <MolNotice tone="info" text={messages.replyMissing} />;
  }
}

function missing(parts: MissingParts, messages: Messages): ReactNode {
  switch (parts.kind) {
    case "none":
      return null;
    case "some":
      return (
        <AtomText
          text={messages.missing(parts.parts)}
          font="body-small"
          color="muted"
          element="p"
        />
      );
  }
}

function attachmentNotice(
  form: CircularForm,
  messages: Messages,
  size: (bytes: number) => string,
): ReactNode {
  const notice = form.attachmentNotice;
  switch (notice.kind) {
    case "none":
      return null;
    case "too-many":
      return <MolNotice tone="danger" text={messages.tooMany(form.maxFiles)} />;
    case "too-large":
      return (
        <MolNotice
          tone="danger"
          text={messages.tooLarge(size(form.maxTotalBytes))}
        />
      );
    case "refused":
      return (
        <MolNotice tone="danger" text={messages.fileRefused(notice.name)} />
      );
  }
}

function result(
  result: SendResult,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (result.kind) {
    case "none":
      return null;
    case "sent":
      return (
        <MolNotice
          tone="info"
          text={messages.sent(result.reachedCount, result.skipped)}
        />
      );
    case "partial":
      return (
        <>
          <MolNotice
            tone="danger"
            text={messages.partial(
              result.reachedCount,
              result.notReached.length,
              reason(result.failure, messages),
            )}
          />
          <AtomText
            text={messages.notReached(result.notReached)}
            font="body"
            element="p"
          />
          <AtomText
            text={messages.draftKept}
            font="body-small"
            color="muted"
            element="p"
          />
          <AtomButton
            label={messages.retry(result.notReached.length)}
            appearance="primary"
            state={result.retry}
            onPress={props.onRetry}
          />
        </>
      );
    case "refused":
      return <MolNotice tone="danger" text={messages.refused[result.reason]} />;
    case "outcomeUnknown":
      return <MolNotice tone="danger" text={messages.outcomeUnknown} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.sendFailed} />;
  }
}

function reason(failure: SendFailure, messages: Messages): string {
  switch (failure.step) {
    case "connect":
      return messages.reason.connect;
    case "authenticate":
      return messages.reason.authenticate;
    case "sender":
    case "recipient":
    case "message":
      return messages.reason.rejected(failure.smtpCode);
    case "other":
      return messages.reason.other(failure.smtpCode);
  }
}

function confirmDialog(
  form: CircularForm,
  props: Props,
  messages: Messages,
  size: (bytes: number) => string,
): ReactNode {
  const confirmation = form.confirmation;
  const facts = [
    { label: messages.confirm.from, value: form.authorName },
    ...replyFact(form, messages),
    { label: messages.confirm.subject, value: form.subject },
    {
      label: messages.confirm.attachments,
      value: attachmentsFact(form.attachments, messages, size),
    },
  ];
  switch (confirmation.kind) {
    case "closed":
      return (
        <OrgConfirmDialog
          isOpen={false}
          title={messages.confirm.title}
          description={messages.send}
          confirmLabel={messages.send}
          cancelLabel={messages.confirm.cancel}
          tone="primary"
          onConfirm={props.onConfirm}
          onClose={props.onCancel}
        />
      );
    case "statuses":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.confirm.title}
          description={messages.confirm.statuses(
            confirmation.count,
            confirmation.statusNames,
          )}
          facts={facts}
          confirmLabel={messages.confirm.confirm(confirmation.count)}
          cancelLabel={messages.confirm.cancel}
          tone="primary"
          confirmState={confirmation.state}
          onConfirm={props.onConfirm}
          onClose={props.onCancel}
        />
      );
    case "list":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.confirm.title}
          description={messages.confirm.list(
            confirmation.count,
            confirmation.listName,
          )}
          facts={facts}
          confirmLabel={messages.confirm.confirm(confirmation.count)}
          cancelLabel={messages.confirm.cancel}
          tone="primary"
          confirmState={confirmation.state}
          onConfirm={props.onConfirm}
          onClose={props.onCancel}
        />
      );
    case "rest":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.confirm.title}
          description={messages.confirm.rest(confirmation.count)}
          facts={facts}
          confirmLabel={messages.confirm.confirm(confirmation.count)}
          cancelLabel={messages.confirm.cancel}
          tone="primary"
          confirmState={confirmation.state}
          onConfirm={props.onConfirm}
          onClose={props.onCancel}
        />
      );
  }
}

function replyFact(
  form: CircularForm,
  messages: Messages,
): { label: string; value: string }[] {
  switch (form.reply.kind) {
    case "address":
      return [{ label: messages.confirm.reply, value: form.reply.address }];
    case "missing":
      return [];
  }
}

function attachmentsFact(
  attachments: readonly AttachmentEntry[],
  messages: Messages,
  size: (bytes: number) => string,
): string {
  return messages.confirm.attachmentList(
    attachments.map((attachment) => attachment.name),
    size(attachments.reduce((sum, attachment) => sum + attachment.size, 0)),
  );
}

function leaveDialog(props: Props, messages: Messages): ReactNode {
  const leave = props.state.leave;
  switch (leave.kind) {
    case "none":
      return (
        <OrgConfirmDialog
          isOpen={false}
          title={messages.leave.title}
          description={messages.leave.draft}
          confirmLabel={messages.leave.leave}
          cancelLabel={messages.leave.stay}
          onConfirm={props.onLeave}
          onClose={props.onStay}
        />
      );
    case "asking":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.leave.title}
          description={messages.leave[leave.reason]}
          confirmLabel={messages.leave.leave}
          cancelLabel={messages.leave.stay}
          onConfirm={props.onLeave}
          onClose={props.onStay}
        />
      );
  }
}
