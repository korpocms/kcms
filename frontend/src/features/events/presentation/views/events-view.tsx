import type { ReactElement, ReactNode } from "react";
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
import {
  type EndlessScrollSection,
  OrgEndlessScroll,
} from "../../../../design-system/organisms/endless-scroll/org-endless-scroll.tsx";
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
export type DoneChange =
  | "saved"
  | "deleted"
  | "duplicated"
  | "skipped"
  | "unskipped"
  | "cancelledDate"
  | "uncancelled";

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
/** Days of a series, YYYY-MM-DD, if it has any. */
export type SeriesDays =
  | { readonly kind: "none" }
  | { readonly kind: "dates"; readonly dates: readonly string[] };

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
  /** The address of the event's page, such as /app/events/2027-01-16-kneipe. */
  readonly pageHref: string;
  readonly repetition: Repetition;
  /** Days of the series that are skipped, YYYY-MM-DD. */
  readonly skipped: SeriesDays;
  /** Days of the series that are cancelled but still shown, YYYY-MM-DD. */
  readonly cancelled: SeriesDays;
};

/**
 * The events of one month, by start.
 */
export type EventMonth = {
  readonly key: string;
  readonly year: number;
  /** From 1 for January. */
  readonly month: number;
  readonly content:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "loaded"; readonly events: readonly EventItem[] };
};

/**
 * The event list by month. While the list is endless it grows at both
 * ends as the user scrolls; a search shows its matches only. Each new
 * count of scrollTo brings that month to the top.
 */
export type EventListState = {
  readonly months: readonly EventMonth[];
  readonly isEndless: boolean;
  readonly scrollTo: { readonly key: string; readonly count: number };
};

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
 * it is deleted, or choosing the day of a series that is skipped or
 * cancelled.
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
      readonly kind: "skip" | "cancelDate";
      readonly date: string;
      readonly dateProblem: FieldProblem;
    };

/**
 * What the event administration shows.
 */
export type EventsState = {
  readonly list: EventListState;
  /** A search over every event; empty for none. */
  readonly search: string;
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

const ACTIONS = {
  duplicate: "duplicate",
  skip: "skip",
  cancelDate: "cancelDate",
  delete: "delete",
} as const;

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
  onDeselect: () => void;
  onReachStart: () => void;
  onReachEnd: () => void;
  onSearchChange: (search: string) => void;
  onCreate: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onSkip: () => void;
  onUnskip: (date: string) => void;
  onCancelDate: () => void;
  onUncancel: (date: string) => void;
  onFormChange: (form: EventForm) => void;
  onVisibilityChange: (visibility: string) => void;
  onFrequencyChange: (frequency: string) => void;
  onDialogDateChange: (date: string) => void;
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
      masterToolbar={
        <MolSearchField
          label={messages.events.search}
          value={props.state.search}
          onChange={props.onSearchChange}
        />
      }
      master={eventList(props, messages)}
      detail={
        <>
          {pageNotice(props.state, messages)}
          {detail(props, messages)}
        </>
      }
      narrowPanel={narrowPanel(props, messages)}
      overlays={
        <>
          {dialog(props, messages)}
          <AtomToast state={toastState(props.state.toast, messages)} />
        </>
      }
    />
  );
}

/** On narrow screens the chosen event opens in a side panel. */
function narrowPanel(
  props: Props,
  messages: Messages,
): {
  isOpen: boolean;
  title: string;
  closeLabel: string;
  onClose: () => void;
} {
  const panel = {
    closeLabel: messages.events.closeDetail,
    onClose: props.onDeselect,
  };
  const chosen = props.state.detail;
  switch (chosen.kind) {
    case "none":
      return { ...panel, isOpen: false, title: messages.events.title };
    case "existing":
      return { ...panel, isOpen: true, title: chosen.event.title };
  }
}

function eventList(props: Props, messages: Messages): ReactNode {
  const list = props.state.list;
  return (
    <OrgEndlessScroll
      sections={list.months.map((month) =>
        monthSection(month, props, messages),
      )}
      onReachStart={endless(list.isEndless, props.onReachStart)}
      onReachEnd={endless(list.isEndless, props.onReachEnd)}
      scrollTo={list.scrollTo}
    />
  );
}

/** The callback that loads more months, only while the list is endless. */
function endless(
  isEndless: boolean,
  onReach: () => void,
): (() => void) | undefined {
  switch (isEndless) {
    case false:
      return undefined;
    case true:
      return onReach;
  }
}

function monthSection(
  month: EventMonth,
  props: Props,
  messages: Messages,
): EndlessScrollSection {
  const title = messages.events.monthTitle(month.month, month.year);
  return {
    key: month.key,
    content: (
      <>
        <AtomText text={title} font="label" element="h2" />
        {monthEvents(month, title, props, messages)}
      </>
    ),
  };
}

function monthEvents(
  month: EventMonth,
  title: string,
  props: Props,
  messages: Messages,
): ReactNode {
  const content = month.content;
  switch (content.kind) {
    case "loading":
      return (
        <OrgItemList
          label={title}
          emptyText={messages.events.empty}
          items={[]}
          loadingLabel={messages.common.loading}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "loaded":
      return (
        <OrgItemList
          label={title}
          emptyText={messages.events.empty}
          items={content.events.map((event) => ({
            id: event.id,
            label: event.title,
            detail: rowText(event, messages.time),
            isStruck: event.isCancelled,
            badges: eventBadges(event, messages, false),
          }))}
          selectedId={props.state.selectedId}
          onSelect={props.onSelect}
        />
      );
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
      return nothingSelected(messages);
    case "existing": {
      const event = state.detail.event;
      return (
        <>
          <MolTitleMessage
            title={event.title}
            isTitleStruck={event.isCancelled}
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
                    ...seriesActions(event.repetition, props, messages),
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
            links={[
              {
                label: messages.events.openPage,
                href: event.pageHref,
                opensInNewTab: true,
              },
            ]}
            action={{ label: messages.common.edit, onPress: props.onEdit }}
          />
          {seriesDays(
            event.skipped,
            messages.events.skippedTitle,
            messages.events.skippedDate,
            { label: messages.events.unskip, onPress: props.onUnskip },
            messages,
          )}
          {seriesDays(
            event.cancelled,
            messages.events.cancelledTitle,
            messages.events.cancelledDate,
            { label: messages.events.uncancel, onPress: props.onUncancel },
            messages,
          )}
        </>
      );
    }
  }
}

/** Skipped or cancelled days of a series, each with the action to take it back. */
function seriesDays(
  days: SeriesDays,
  title: string,
  label: (date: string) => string,
  action: { label: string; onPress: (date: string) => void },
  messages: Messages,
): ReactNode {
  switch (days.kind) {
    case "none":
      return null;
    case "dates":
      return (
        <>
          <AtomText text={title} font="label" element="h3" />
          <OrgItemList
            label={title}
            emptyText={messages.events.empty}
            items={days.dates.map((date) => ({
              id: date,
              label: label(dateText(date)),
            }))}
            action={action}
          />
        </>
      );
  }
}

/** Skipping or cancelling a single day, which only a series offers. */
function seriesActions(
  repetition: Repetition,
  props: Props,
  messages: Messages,
): readonly { id: string; label: string; onAction: () => void }[] {
  switch (repetition.kind) {
    case "none":
      return [];
    case "repeats":
      return [
        {
          id: ACTIONS.skip,
          label: messages.events.skip,
          onAction: props.onSkip,
        },
        {
          id: ACTIONS.cancelDate,
          label: messages.events.cancelDate,
          onAction: props.onCancelDate,
        },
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

function nothingSelected(messages: Messages): ReactNode {
  return (
    <OrgEmptyState
      glyph={glyphs.info}
      title={messages.common.nothingSelectedTitle}
      message={messages.common.nothingSelectedMessage}
    />
  );
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  const edit: DialogBase = {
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
      return dateDialog(
        state.dialog,
        edit,
        {
          title: messages.events.skipTitle,
          description: messages.events.skipDescription,
          submitLabel: messages.events.skipSubmit,
        },
        props,
        messages,
      );
    case "cancelDate":
      return dateDialog(
        state.dialog,
        edit,
        {
          title: messages.events.cancelDateTitle,
          description: messages.events.cancelDateDescription,
          submitLabel: messages.events.cancelDateSubmit,
        },
        props,
        messages,
      );
  }
}

/** What every edit dialog of the page shares. */
type DialogBase = {
  readonly isOpen: boolean;
  readonly notice: ReactNode;
  readonly submitLabel: string;
  readonly cancelLabel: string;
  readonly submitState: ButtonState;
  readonly onSubmit: () => void;
  readonly onClose: () => void;
};

/** The dialog that asks for the day of a series to skip or cancel. */
function dateDialog(
  dialog: Extract<EventDialogState, { kind: "skip" | "cancelDate" }>,
  edit: DialogBase,
  texts: { title: string; description: string; submitLabel: string },
  props: Props,
  messages: Messages,
): ReactElement {
  return (
    <OrgEditDialog
      {...edit}
      {...texts}
      fields={
        <MolDateField
          label={messages.events.skipDate}
          value={dialog.date}
          onChange={props.onDialogDateChange}
          isRequired={true}
          error={fieldError(dialog.dateProblem, messages.common.dateInvalid)}
        />
      }
    />
  );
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
    case "cancelDate":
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
