import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import { MolCheckboxField } from "../../../../design-system/molecules/checkbox-field/mol-checkbox-field.tsx";
import { MolDateField } from "../../../../design-system/molecules/date-field/mol-date-field.tsx";
import { OrgFieldRow } from "../../../../design-system/organisms/field-row/org-field-row.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolSearchSelect } from "../../../../design-system/molecules/search-select/mol-search-select.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { chargierenMessages } from "../messages/chargieren-messages";
import type { Messages } from "./date-details-view";

/** Whether a field was filled in wrongly. */
export type FieldProblem = "none" | "invalid";

/**
 * A Chargiertermin as it is typed. date is YYYY-MM-DD or empty while it
 * is incomplete, time as typed, empty for all day; hostId is empty
 * without a host.
 */
export type DateForm = {
  readonly name: string;
  readonly hostId: string;
  readonly date: string;
  readonly time: string;
  readonly location: string;
  readonly dressCode: string;
  readonly isCancelled: boolean;
  readonly nameProblem: FieldProblem;
  readonly hostProblem: FieldProblem;
  readonly dateProblem: FieldProblem;
  readonly timeProblem: FieldProblem;
};

/** An organization to choose as host. */
export type HostChoice = { readonly id: string; readonly name: string };

/** The hosts to choose from; until they load, only the present one. */
export type HostChoices = {
  readonly kind: "loading" | "failed" | "loaded";
  readonly hosts: readonly HostChoice[];
};

/** Why the last change was not done. */
export type EditorNotice = "none" | "failed" | "unknown-date";

/** Whether a Chargiertermin was just saved; a new key shows it again. */
export type SavedToast =
  | { readonly kind: "none" }
  | { readonly kind: "shown"; readonly key: number };

/** The dialogs that change a Chargiertermin. */
export type DateEditorState = {
  readonly dialog:
    | { readonly kind: "none" }
    | {
        readonly kind: "create" | "edit";
        readonly form: DateForm;
        readonly choices: HostChoices;
      }
    | { readonly kind: "delete"; readonly name: string };
  readonly notice: EditorNotice;
  readonly saved: SavedToast;
  readonly busy: ButtonState;
};

type Props = {
  state: DateEditorState;
  onFormChange: (form: DateForm) => void;
  onSubmit: () => void;
  onClose: () => void;
};

type EditDialog = Extract<
  DateEditorState["dialog"],
  { kind: "create" | "edit" }
>;

/**
 * The side panel that creates or changes a Chargiertermin, and the
 * question before it is deleted (PRD 016).
 */
export function DateEditorView(props: Props): ReactElement {
  const messages = useMessages(chargierenMessages);
  return (
    <TemplateEmbedded
      content={null}
      overlay={dialog(props, messages)}
      toast={<AtomToast state={toast(props.state.saved, messages)} />}
    />
  );
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  const edit = {
    isOpen: true,
    presentation: "side-panel",
    notice: notice(state.notice, messages),
    cancelLabel: messages.common.cancel,
    submitState: state.busy,
    onSubmit: props.onSubmit,
    onClose: props.onClose,
  } as const;
  switch (state.dialog.kind) {
    case "none":
      return null;
    case "create":
      return (
        <OrgEditDialog
          {...edit}
          title={messages.editor.newTitle}
          submitLabel={messages.common.create}
          fields={fields(state.dialog, props, messages)}
        />
      );
    case "edit":
      return (
        <OrgEditDialog
          {...edit}
          title={messages.editor.editTitle}
          submitLabel={messages.common.save}
          fields={fields(state.dialog, props, messages)}
        />
      );
    case "delete":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.editor.deleteTitle}
          description={messages.editor.deleteDescription(state.dialog.name)}
          confirmLabel={messages.common.delete}
          cancelLabel={messages.common.cancel}
          confirmState={state.busy}
          onConfirm={props.onSubmit}
          onClose={props.onClose}
        />
      );
  }
}

function fields(
  dialog: EditDialog,
  props: Props,
  messages: Messages,
): ReactNode {
  const { form } = dialog;
  const texts = messages.editor;
  const change = (next: Partial<DateForm>): void =>
    props.onFormChange({ ...form, ...next });
  return (
    <>
      <MolTextField
        label={texts.name}
        value={form.name}
        onChange={(name) => change({ name })}
        autoComplete="off"
        isRequired={true}
        error={fieldError(form.nameProblem, texts.nameMissing)}
      />
      {hostField(dialog, change, messages)}
      <OrgFieldRow
        long={
          <MolDateField
            label={texts.date}
            value={form.date}
            onChange={(date) => change({ date })}
            isRequired={true}
            hint={texts.startsAtHint}
            error={fieldError(form.dateProblem, texts.dateInvalid)}
          />
        }
        short={
          <MolTextField
            label={texts.startsAt}
            value={form.time}
            onChange={(time) => change({ time })}
            autoComplete="off"
            error={fieldError(form.timeProblem, texts.startsAtInvalid)}
          />
        }
      />
      <MolTextField
        label={texts.location}
        value={form.location}
        onChange={(location) => change({ location })}
        autoComplete="off"
      />
      <MolTextField
        label={texts.dressCode}
        value={form.dressCode}
        onChange={(dressCode) => change({ dressCode })}
        autoComplete="off"
        suggestions={texts.dressCodes}
      />
      {cancelledField(dialog, change, messages)}
    </>
  );
}

/** The host, chosen by name; emptying the field takes it back. */
function hostField(
  dialog: EditDialog,
  change: (next: Partial<DateForm>) => void,
  messages: Messages,
): ReactNode {
  const { form, choices } = dialog;
  const chosen = choices.hosts
    .filter((host) => host.id === form.hostId)
    .map((host) => host.name)
    .join("");
  return (
    <MolSearchSelect
      label={messages.editor.host}
      value={chosen}
      options={choices.hosts.map((host) => host.name)}
      isClearable={true}
      hint={messages.editor.hostHint}
      error={hostError(form.hostProblem, choices.kind, messages)}
      onChange={(name) => change({ hostId: hostIdOf(name, choices.hosts) })}
    />
  );
}

/** The ID of the host with the name, or empty for none. */
function hostIdOf(name: string, hosts: readonly HostChoice[]): string {
  return hosts
    .filter((host) => host.name === name)
    .slice(0, 1)
    .map((host) => host.id)
    .join("");
}

function hostError(
  problem: FieldProblem,
  choices: HostChoices["kind"],
  messages: Messages,
): string | undefined {
  switch (choices) {
    case "failed":
      return messages.editor.hostsFailed;
    case "loading":
    case "loaded":
      return fieldError(problem, messages.editor.hostUnknown);
  }
}

/** Only an existing Chargiertermin can be called off. */
function cancelledField(
  dialog: EditDialog,
  change: (next: Partial<DateForm>) => void,
  messages: Messages,
): ReactNode {
  switch (dialog.kind) {
    case "create":
      return null;
    case "edit":
      return (
        <MolCheckboxField
          label={messages.editor.cancelled}
          hint={messages.editor.cancelledHint}
          isSelected={dialog.form.isCancelled}
          onChange={(isCancelled) => change({ isCancelled })}
        />
      );
  }
}

/**
 * Why the last change was not done, in the panel, or on the page after a
 * failed deletion.
 */
export function notice(value: EditorNotice, messages: Messages): ReactNode {
  switch (value) {
    case "none":
      return null;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.failed} />;
    case "unknown-date":
      return <MolNotice tone="danger" text={messages.common.unknownDate} />;
  }
}

function fieldError(
  problem: FieldProblem,
  message: string,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "invalid":
      return message;
  }
}

function toast(saved: SavedToast, messages: Messages): ToastState {
  switch (saved.kind) {
    case "none":
      return { status: "none" };
    case "shown":
      return {
        status: "shown",
        key: String(saved.key),
        message: messages.common.saved,
      };
  }
}
