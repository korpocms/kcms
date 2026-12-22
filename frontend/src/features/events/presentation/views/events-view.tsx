import { Fragment, type ReactElement, type ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomMenu } from "../../../../design-system/atoms/menu/atom-menu.tsx";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolCheckboxField } from "../../../../design-system/molecules/checkbox-field/mol-checkbox-field.tsx";
import { MolDateField } from "../../../../design-system/molecules/date-field/mol-date-field.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolRadioGroup } from "../../../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { MolSearchField } from "../../../../design-system/molecules/search-field/mol-search-field.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { MolTitleMessage } from "../../../../design-system/molecules/title-message/mol-title-message.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateMasterDetail } from "../../../../design-system/templates/master-detail/template-master-detail.tsx";
import { eventsMessages } from "../messages/events-messages";
import {
  compactStartText,
  dayText,
  type TimeWords,
  wallClock,
  whenText,
} from "./event-time";

/**
 * Why the last change was not done, shown in the open dialog or on the
 * page.
 */
export type ChangeNotice =
  | "none"
  | "title-missing"
  | "ends-before-start"
  | "invalid-recurrence"
  | "outside-series"
  | "in-use"
  | "refused"
  | "failed";

/**
 * What a change that was done did, told by a short toast.
 */
export type DoneChange = "saved" | "deleted" | "duplicated" | "skipped";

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
 * How often an event repeats.
 */
export type Frequency = "daily" | "weekly" | "monthly";

/**
 * Whether and how an event repeats; until is YYYY-MM-DD.
 */
export type Repetition =
  | { readonly kind: "none" }
  | {
      readonly kind: "repeats";
      readonly frequency: Frequency;
      readonly interval: number;
      readonly until: string;
    };

/**
 * Where an event takes place besides its location name: the house of
 * the Verbindung, or an address.
 */
export type Place =
  | { readonly kind: "house" }
  | { readonly kind: "address"; readonly address: string };

/**
 * An event of the list. Start and end are UTC timestamps, shown in
 * timeZone; texts that are empty are not shown.
 */
export type EventItem = {
  readonly id: string;
  readonly title: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly timeZone: string;
  readonly isAllDay: boolean;
  readonly locationName: string;
  readonly place: Place;
  readonly dressCode: string;
  readonly description: string;
  readonly obligation: {
    readonly displayName: string;
    readonly abbreviation: string;
  };
  readonly visibility: "internal" | "public";
  readonly isCancelled: boolean;
  /** The address of the event's page on the website, such as /veranstaltungen/2027-01-16-kneipe. */
  readonly pagePath: string;
  readonly repetition: Repetition;
  /** Days of the series that are skipped, YYYY-MM-DD. */
  readonly skippedDates: readonly string[];
};

/**
 * The events of one month, by start.
 */
export type EventMonth = {
  readonly key: string;
  readonly year: number;
  /** From 1 for January. */
  readonly month: number;
  readonly events: readonly EventItem[];
};

/**
 * The event list: loading, failed, empty, or the events by month.
 */
export type EventListState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "empty" }
  | { readonly kind: "loaded"; readonly months: readonly EventMonth[] };

/**
 * The repetition as typed: the interval as text until it is checked.
 */
export type RepetitionForm =
  | { readonly kind: "none" }
  | {
      readonly kind: "repeats";
      readonly frequency: Frequency;
      readonly interval: string;
      readonly until: string;
    };

/**
 * A new or existing event as typed. Timed events use startsAt and endsAt,
 * UTC timestamps entered in timeZone; all-day events startsOn and endsOn,
 * YYYY-MM-DD. Each is empty while incomplete.
 */
export type EventForm = {
  readonly title: string;
  readonly isAllDay: boolean;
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
  readonly repetition: RepetitionForm;
  readonly titleProblem: FieldProblem;
  readonly startProblem: FieldProblem;
  readonly endProblem: FieldProblem;
  readonly intervalProblem: FieldProblem;
  readonly untilProblem: FieldProblem;
};

/**
 * The open dialog: none, creating or editing an event, confirming that
 * it is deleted, or choosing the day of a series that is skipped.
 */
export type EventDialogState =
  | { readonly kind: "none" }
  | {
      readonly kind: "create" | "edit";
      readonly form: EventForm;
      readonly obligationOptions: readonly Choice[];
    }
  | { readonly kind: "delete"; readonly title: string }
  | {
      readonly kind: "skip";
      readonly date: string;
      readonly dateProblem: FieldProblem;
    };

/**
 * Which events the list shows: those of a semester, or all when
 * semesterId is empty, and a search that covers every semester.
 */
export type EventFilter = {
  readonly semesterId: string;
  readonly semesterOptions: readonly Choice[];
  readonly search: string;
};

/**
 * What the event administration shows.
 */
export type EventsState = {
  readonly list: EventListState;
  readonly filter: EventFilter;
  readonly selectedId: string | undefined;
  readonly detail:
    | { readonly kind: "none" }
    | { readonly kind: "existing"; readonly event: EventItem };
  readonly dialog: EventDialogState;
  readonly notice: ChangeNotice;
  readonly toast: DoneToast;
  readonly busy: ButtonState;
};

type Messages = (typeof eventsMessages)["de-DE"];

/** The value of the semester choice that shows every event. */
const ALL_SEMESTERS = "";

const ACTIONS = { duplicate: "duplicate", delete: "delete" } as const;

const VISIBILITIES = ["internal", "public"] as const;

const FREQUENCIES = ["daily", "weekly", "monthly"] as const;

/** What "Wiederholung hinzufügen" starts with: every week, until a day to enter. */
const NEW_REPETITION: RepetitionForm = {
  kind: "repeats",
  frequency: "weekly",
  interval: "1",
  until: "",
};

type Props = {
  state: EventsState;
  onSelect: (id: string) => void;
  onSemesterChange: (semesterId: string) => void;
  onSearchChange: (search: string) => void;
  onCreate: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onSkip: () => void;
  onFormChange: (form: EventForm) => void;
  onVisibilityChange: (visibility: string) => void;
  onFrequencyChange: (frequency: string) => void;
  onSkipDateChange: (date: string) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/**
 * The events by month next to the chosen one's details, and the dialogs
 * that change them (PRD 007).
 */
export function EventsView(props: Props): ReactElement {
  const messages = useMessages(eventsMessages);
  return (
    <TemplateMasterDetail
      navigation={
        <OrgPageHeader
          title={messages.events.title}
          description={messages.events.description}
          primaryAction={{
            label: messages.events.create,
            onPress: props.onCreate,
          }}
        />
      }
      master={
        <>
          <AtomSelect
            label={messages.events.semester}
            value={props.state.filter.semesterId}
            options={[
              ...props.state.filter.semesterOptions,
              { value: ALL_SEMESTERS, label: messages.events.allSemesters },
            ]}
            onChange={props.onSemesterChange}
          />
          <MolSearchField
            label={messages.events.search}
            value={props.state.filter.search}
            onChange={props.onSearchChange}
          />
          {eventList(props, messages)}
        </>
      }
      detail={
        <>
          {pageNotice(props.state, messages)}
          {detail(props, messages)}
          {dialog(props, messages)}
          <AtomToast state={toastState(props.state.toast, messages)} />
        </>
      }
    />
  );
}

function eventList(props: Props, messages: Messages): ReactNode {
  const list = props.state.list;
  switch (list.kind) {
    case "loading":
      return (
        <OrgItemList
          label={messages.events.list}
          emptyText={messages.events.empty}
          items={[]}
          loadingLabel={messages.common.loading}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "empty":
      return (
        <OrgItemList
          label={messages.events.list}
          emptyText={messages.events.empty}
          items={[]}
        />
      );
    case "loaded":
      return list.months.map((month) => {
        const title = messages.events.monthTitle(month.month, month.year);
        return (
          <Fragment key={month.key}>
            <AtomText text={title} font="label" element="h2" />
            <OrgItemList
              label={title}
              emptyText={messages.events.empty}
              items={month.events.map((event) => ({
                id: event.id,
                label: event.title,
                detail: rowText(event, messages.time),
                badges: eventBadges(event, messages, false),
              }))}
              selectedId={props.state.selectedId}
              onSelect={props.onSelect}
            />
          </Fragment>
        );
      });
  }
}

/** Day, start, and location of a list row: "Sa, 16.01. · 20 c.t. · Kneipsaal". */
function rowText(event: EventItem, words: TimeWords): string {
  return [
    dayText(wallClock(event.startsAt, event.timeZone), words, true),
    compactStartText(event, words),
    event.locationName,
  ]
    .filter((part) => part !== "")
    .join(" · ");
}

/** The Kürzel, public, repetition with withRepetition, and cancelled marks. */
function eventBadges(
  event: EventItem,
  messages: Messages,
  withRepetition: boolean,
): readonly { label: string; tone: BadgeToneRole }[] {
  const badges: { label: string; tone: BadgeToneRole }[] = [
    { label: event.obligation.abbreviation, tone: "neutral" },
  ];
  switch (event.visibility) {
    case "internal":
      break;
    case "public":
      badges.push({ label: messages.events.publicBadge, tone: "primary" });
      break;
  }
  switch (withRepetition) {
    case false:
      break;
    case true:
      badges.push(
        ...repetitionText(event.repetition, messages).map((label) => ({
          label,
          tone: "neutral" as const,
        })),
      );
      break;
  }
  switch (event.isCancelled) {
    case false:
      break;
    case true:
      badges.push({ label: messages.events.cancelledBadge, tone: "danger" });
      break;
  }
  return badges;
}

/** The repetition as a text, or none for a single event. */
function repetitionText(
  repetition: Repetition,
  messages: Messages,
): readonly string[] {
  switch (repetition.kind) {
    case "none":
      return [];
    case "repeats":
      return [
        messages.events.repetitionText(
          repetition.frequency,
          repetition.interval,
          dateText(repetition.until),
        ),
      ];
  }
}

/** A day of the form YYYY-MM-DD as 16.01.2027. */
function dateText(date: string): string {
  return date.split("-").reverse().join(".");
}

function detail(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  switch (state.detail.kind) {
    case "none":
      return nothingSelected(state.list, messages);
    case "existing": {
      const event = state.detail.event;
      return (
        <>
          <MolTitleMessage
            title={event.title}
            message={whenText(event, messages.time)}
            badges={eventBadges(event, messages, true)}
            action={
              <AtomMenu
                label={messages.events.actions(event.title)}
                groups={[
                  [
                    {
                      id: ACTIONS.duplicate,
                      label: messages.events.duplicate,
                      onAction: props.onDuplicate,
                    },
                    ...skipAction(event.repetition, props, messages),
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
            }
          />
          <OrgDataSection
            title={messages.events.details}
            rows={detailRows(event, messages)}
            action={{ label: messages.common.edit, onPress: props.onEdit }}
          />
        </>
      );
    }
  }
}

/** Skipping a single day, which only a series offers. */
function skipAction(
  repetition: Repetition,
  props: Props,
  messages: Messages,
): readonly { id: string; label: string; onAction: () => void }[] {
  switch (repetition.kind) {
    case "none":
      return [];
    case "repeats":
      return [
        { id: "skip", label: messages.events.skip, onAction: props.onSkip },
      ];
  }
}

function detailRows(
  event: EventItem,
  messages: Messages,
): readonly { label: string; value: string }[] {
  return [
    { label: messages.events.when, value: whenText(event, messages.time) },
    ...repetitionText(event.repetition, messages).map((value) => ({
      label: messages.events.repetition,
      value,
    })),
    {
      label: messages.events.skippedDates,
      value: event.skippedDates.map(dateText).join(", "),
    },
    { label: messages.events.location, value: event.locationName },
    { label: messages.events.address, value: placeText(event.place, messages) },
    { label: messages.events.dressCode, value: event.dressCode },
    {
      label: messages.events.obligation,
      value: `${event.obligation.displayName} (${event.obligation.abbreviation})`,
    },
    {
      label: messages.events.visibility,
      value: visibilityText(event.visibility, messages),
    },
    {
      label: messages.events.page,
      value: messages.events.pageText(event.pagePath),
    },
    { label: messages.events.descriptionField, value: event.description },
  ].filter((row) => row.value !== "");
}

function placeText(place: Place, messages: Messages): string {
  switch (place.kind) {
    case "house":
      return messages.events.house;
    case "address":
      return place.address;
  }
}

function visibilityText(
  visibility: EventItem["visibility"],
  messages: Messages,
): string {
  switch (visibility) {
    case "internal":
      return messages.events.internalText;
    case "public":
      return messages.events.publicText;
  }
}

function nothingSelected(list: EventListState, messages: Messages): ReactNode {
  switch (list.kind) {
    case "failed":
      return null;
    case "empty":
    case "loading":
    case "loaded":
      return (
        <OrgEmptyState
          glyph={glyphs.info}
          title={messages.common.nothingSelectedTitle}
          message={messages.common.nothingSelectedMessage}
        />
      );
  }
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  const edit = {
    isOpen: true,
    notice: changeNotice(state.notice, messages),
    submitLabel: messages.common.save,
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
          presentation="side-panel"
          fields={formFields(state.dialog, props, messages)}
        />
      );
    case "edit":
      return (
        <OrgEditDialog
          {...edit}
          title={messages.events.editTitle}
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
    case "skip":
      return (
        <OrgEditDialog
          {...edit}
          title={messages.events.skipTitle}
          description={messages.events.skipDescription}
          submitLabel={messages.events.skipSubmit}
          fields={
            <MolDateField
              label={messages.events.skipDate}
              value={state.dialog.date}
              onChange={props.onSkipDateChange}
              isRequired={true}
              error={fieldError(
                state.dialog.dateProblem,
                messages.common.dateInvalid,
              )}
            />
          }
        />
      );
  }
}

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
      {repetitionFields(form, change, props, messages)}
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
          <MolDateField
            label={messages.events.endsAt}
            value={form.endsAt}
            onChange={(endsAt) => change({ endsAt })}
            timeZone={form.timeZone}
            isRequired={true}
            error={fieldError(form.endProblem, messages.common.dateTimeInvalid)}
          />
        </>
      );
  }
}

function repetitionFields(
  form: EventForm,
  change: (next: Partial<EventForm>) => void,
  props: Props,
  messages: Messages,
): ReactNode {
  const repetition = form.repetition;
  switch (repetition.kind) {
    case "none":
      return (
        <AtomButton
          label={messages.events.addRepetition}
          appearance="quiet"
          onPress={() =>
            change({
              repetition: NEW_REPETITION,
            })
          }
        />
      );
    case "repeats":
      return (
        <>
          <AtomSelect
            label={messages.events.frequency}
            value={repetition.frequency}
            options={FREQUENCIES.map((value) => ({
              value,
              label: messages.events[value],
            }))}
            onChange={props.onFrequencyChange}
          />
          <MolTextField
            label={messages.events.interval}
            value={repetition.interval}
            onChange={(interval) =>
              change({ repetition: { ...repetition, interval } })
            }
            hint={messages.events.intervalHint[repetition.frequency]}
            autoComplete="off"
            isRequired={true}
            error={fieldError(
              form.intervalProblem,
              messages.events.intervalInvalid,
            )}
          />
          <MolDateField
            label={messages.events.until}
            value={repetition.until}
            onChange={(until) =>
              change({ repetition: { ...repetition, until } })
            }
            isRequired={true}
            error={fieldError(form.untilProblem, messages.common.dateInvalid)}
          />
          <AtomButton
            label={messages.events.removeRepetition}
            appearance="quiet"
            onPress={() => change({ repetition: { kind: "none" } })}
          />
        </>
      );
  }
}

function pageNotice(state: EventsState, messages: Messages): ReactNode {
  switch (state.dialog.kind) {
    case "none":
    case "delete":
      return changeNotice(state.notice, messages);
    case "create":
    case "edit":
    case "skip":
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
    case "invalid-recurrence":
      return (
        <MolNotice tone="danger" text={messages.common.invalidRecurrence} />
      );
    case "outside-series":
      return <MolNotice tone="danger" text={messages.common.outsideSeries} />;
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
