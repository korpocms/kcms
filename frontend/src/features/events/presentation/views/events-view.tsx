import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomMenu } from "../../../../design-system/atoms/menu/atom-menu.tsx";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { MolCheckboxField } from "../../../../design-system/molecules/checkbox-field/mol-checkbox-field.tsx";
import { MolDateField } from "../../../../design-system/molecules/date-field/mol-date-field.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolRadioGroup } from "../../../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { eventsMessages } from "../messages/events-messages";

/**
 * Why the last change was not done, shown in the open dialog or on the
 * page.
 */
export type ChangeNotice =
  | "none"
  | "title-missing"
  | "ends-before-start"
  | "in-use"
  | "refused"
  | "failed";

/**
 * What a change that was done did, told by a short toast.
 */
export type DoneChange = "saved" | "deleted" | "duplicated";

/**
 * The toast of the last change that was done; a new key shows it again.
 */
export type DoneToast =
  | { readonly kind: "none" }
  | {
      readonly kind: "shown";
      readonly key: number;
      readonly change: DoneChange;
    };

/**
 * Whether a field is accepted before sending.
 */
export type FieldProblem = "none" | "invalid";

/**
 * A choice of a drop-down.
 */
export type Choice = { readonly value: string; readonly label: string };

/**
 * Where an event takes place besides its location name: the house of
 * the Verbindung, or an address.
 */
export type Place =
  | { readonly kind: "house" }
  | { readonly kind: "address"; readonly address: string };

/**
 * A new or existing event as typed. Timed events use startsAt and endsAt,
 * UTC timestamps entered in timeZone; all-day events startsOn and endsOn,
 * YYYY-MM-DD. Each is empty while incomplete.
 */
export type EventForm = {
  readonly title: string;
  readonly isAllDay: boolean;
  /** A timed event that ends with its start's day; endsAt is unused. */
  readonly isUntilEndOfDay: boolean;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly startsOn: string;
  readonly endsOn: string;
  readonly timeZone: string;
  readonly locationName: string;
  readonly dressCode: string;
  readonly address: string;
  readonly description: string;
  readonly obligationId: string;
  readonly visibility: "internal" | "public";
  readonly isCancelled: boolean;
  readonly titleProblem: FieldProblem;
  readonly startProblem: FieldProblem;
  readonly endProblem: FieldProblem;
};

/**
 * The open dialog: none, creating or editing an event, or confirming
 * that it is deleted.
 */
export type EventDialogState =
  | { readonly kind: "none" }
  | {
      readonly kind: "create" | "edit";
      readonly form: EventForm;
      readonly obligationOptions: readonly Choice[];
    }
  | { readonly kind: "delete"; readonly title: string };

/**
 * The open dialog and how the last change ended.
 */
export type EventEditorState = {
  readonly dialog: EventDialogState;
  readonly notice: ChangeNotice;
  readonly toast: DoneToast;
  readonly busy: ButtonState;
};

/**
 * An event whose details offer the management actions: its title for
 * the menu.
 */
export type ManagedEvent = {
  readonly title: string;
};

type Messages = (typeof eventsMessages)["de-DE"];

const ACTIONS = {
  duplicate: "duplicate",
  delete: "delete",
} as const;

const VISIBILITIES = ["internal", "public"] as const;

type Props = {
  state: EventEditorState;
  onFormChange: (form: EventForm) => void;
  onVisibilityChange: (visibility: string) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/** What the details of an event offer to those who manage events. */
type ManagementProps = {
  event: ManagedEvent;
  state: EventEditorState;
  onDuplicate: () => void;
  onDelete: () => void;
};

/**
 * The dialogs that create and change events, and the toast of the last
 * change (PRD 007). Rendered once by the page that offers them.
 */
export function EventEditor(props: Props): ReactElement {
  const messages = useMessages(eventsMessages);
  return (
    <>
      {dialog(props, messages)}
      <AtomToast state={toastState(props.state.toast, messages)} />
    </>
  );
}

/**
 * The menu with the actions on an event besides changing it.
 */
export function EventActionsMenu(props: ManagementProps): ReactElement {
  const messages = useMessages(eventsMessages);
  return (
    <AtomMenu
      label={messages.events.actions(props.event.title)}
      groups={[
        [
          {
            id: ACTIONS.duplicate,
            label: messages.events.duplicate,
            onAction: props.onDuplicate,
          },
        ],
        [
          {
            id: ACTIONS.delete,
            label: messages.common.delete,
            onAction: props.onDelete,
            appearance: "danger",
          },
        ],
      ]}
    />
  );
}

/**
 * Why the last change on the event was not done.
 */
export function EventManagement(props: ManagementProps): ReactElement {
  const messages = useMessages(eventsMessages);
  return <>{pageNotice(props.state, messages)}</>;
}

function visibilityText(
  visibility: EventForm["visibility"],
  messages: Messages,
): string {
  switch (visibility) {
    case "internal":
      return messages.events.internalText;
    case "public":
      return messages.events.publicText;
  }
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  const edit: DialogBase = {
    isOpen: true,
    notice: changeNotice(state.notice, messages),
    cancelLabel: messages.common.cancel,
    submitState: state.busy,
    onSubmit: props.onDialogSubmit,
    onClose: props.onDialogClose,
  };
  switch (state.dialog.kind) {
    case "none":
      return null;
    case "create":
      return (
        <OrgEditDialog
          {...edit}
          title={messages.events.newTitle}
          submitLabel={messages.common.create}
          presentation="side-panel"
          fields={formFields(state.dialog, props, messages)}
        />
      );
    case "edit":
      return (
        <OrgEditDialog
          {...edit}
          title={messages.events.editTitle}
          submitLabel={messages.common.save}
          presentation="side-panel"
          fields={formFields(state.dialog, props, messages)}
        />
      );
    case "delete":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.events.deleteTitle}
          description={messages.events.deleteDescription(state.dialog.title)}
          confirmLabel={messages.common.delete}
          cancelLabel={messages.common.cancel}
          confirmState={state.busy}
          onConfirm={props.onDialogSubmit}
          onClose={props.onDialogClose}
        />
      );
  }
}

/** What every edit dialog of the page shares. */
type DialogBase = {
  readonly isOpen: boolean;
  readonly notice: ReactNode;
  readonly cancelLabel: string;
  readonly submitState: ButtonState;
  readonly onSubmit: () => void;
  readonly onClose: () => void;
};

function formFields(
  dialog: Extract<EventDialogState, { kind: "create" | "edit" }>,
  props: Props,
  messages: Messages,
): ReactNode {
  const form = dialog.form;
  const change = (next: Partial<EventForm>): void =>
    props.onFormChange({ ...form, ...next });
  return (
    <>
      <MolTextField
        label={messages.events.titleField}
        value={form.title}
        onChange={(title) => change({ title })}
        autoComplete="off"
        isRequired={true}
        error={fieldError(form.titleProblem, messages.common.titleMissing)}
      />
      {periodFields(form, change, messages)}
      <MolCheckboxField
        label={messages.events.allDay}
        isSelected={form.isAllDay}
        onChange={(isAllDay) => change({ isAllDay })}
      />
      <MolTextField
        label={messages.events.location}
        value={form.locationName}
        onChange={(locationName) => change({ locationName })}
        autoComplete="off"
      />
      <MolTextField
        label={messages.events.dressCode}
        value={form.dressCode}
        onChange={(dressCode) => change({ dressCode })}
        autoComplete="off"
        suggestions={messages.events.dressCodes}
      />
      <MolTextField
        label={messages.events.address}
        value={form.address}
        onChange={(address) => change({ address })}
        hint={messages.events.addressHint}
        autoComplete="off"
      />
      <MolTextField
        label={messages.events.descriptionField}
        value={form.description}
        onChange={(description) => change({ description })}
        isMultiline={true}
      />
      <AtomSelect
        label={messages.events.obligation}
        value={form.obligationId}
        options={dialog.obligationOptions}
        onChange={(obligationId) => change({ obligationId })}
      />
      <MolRadioGroup
        label={messages.events.visibility}
        value={form.visibility}
        options={VISIBILITIES.map((value) => ({
          value,
          label: visibilityText(value, messages),
        }))}
        onChange={props.onVisibilityChange}
      />
      <MolCheckboxField
        label={messages.events.cancelled}
        hint={messages.events.cancelledHint}
        isSelected={form.isCancelled}
        onChange={(isCancelled) => change({ isCancelled })}
      />
    </>
  );
}

function periodFields(
  form: EventForm,
  change: (next: Partial<EventForm>) => void,
  messages: Messages,
): ReactNode {
  switch (form.isAllDay) {
    case true:
      return (
        <>
          <MolDateField
            label={messages.events.startsAt}
            value={form.startsOn}
            onChange={(startsOn) => change({ startsOn })}
            isRequired={true}
            error={fieldError(form.startProblem, messages.common.dateInvalid)}
          />
          <MolDateField
            label={messages.events.endsAt}
            value={form.endsOn}
            onChange={(endsOn) => change({ endsOn })}
            isRequired={true}
            error={fieldError(form.endProblem, messages.common.dateInvalid)}
          />
        </>
      );
    case false:
      return (
        <>
          <MolDateField
            label={messages.events.startsAt}
            value={form.startsAt}
            onChange={(startsAt) => change({ startsAt })}
            timeZone={form.timeZone}
            isRequired={true}
            error={fieldError(
              form.startProblem,
              messages.common.dateTimeInvalid,
            )}
          />
          <MolCheckboxField
            label={messages.events.untilEndOfDay}
            isSelected={form.isUntilEndOfDay}
            onChange={(isUntilEndOfDay) => change({ isUntilEndOfDay })}
          />
          {timedEndField(form, change, messages)}
        </>
      );
  }
}

/** The end of a timed event, unless it lasts until the end of the day. */
function timedEndField(
  form: EventForm,
  change: (next: Partial<EventForm>) => void,
  messages: Messages,
): ReactNode {
  switch (form.isUntilEndOfDay) {
    case true:
      return null;
    case false:
      return (
        <MolDateField
          label={messages.events.endsAt}
          value={form.endsAt}
          onChange={(endsAt) => change({ endsAt })}
          timeZone={form.timeZone}
          isRequired={true}
          error={fieldError(form.endProblem, messages.common.dateTimeInvalid)}
        />
      );
  }
}

function pageNotice(state: EventEditorState, messages: Messages): ReactNode {
  switch (state.dialog.kind) {
    case "none":
    case "delete":
      return changeNotice(state.notice, messages);
    case "create":
    case "edit":
      return null;
  }
}

/**
 * The notice of a change that was not done.
 */
function changeNotice(notice: ChangeNotice, messages: Messages): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "title-missing":
      return <MolNotice tone="danger" text={messages.common.titleMissing} />;
    case "ends-before-start":
      return <MolNotice tone="danger" text={messages.common.endsBeforeStart} />;
    case "in-use":
      return <MolNotice tone="danger" text={messages.common.inUse} />;
    case "refused":
      return <MolNotice tone="danger" text={messages.common.refused} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.failed} />;
  }
}

function toastState(toast: DoneToast, messages: Messages): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "shown":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.common[toast.change],
      };
  }
}

/**
 * The error of a field, if it has a problem.
 */
export function fieldError(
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
