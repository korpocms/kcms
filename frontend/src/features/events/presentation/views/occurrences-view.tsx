import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type ClockReading,
  compactStartText,
  dayText,
  hoursText,
  startText,
  type TimeWords,
  weekdayText,
} from "../../../../core/i18n/public-api/time-text";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomChoiceMenu } from "../../../../design-system/atoms/choice-menu/atom-choice-menu.tsx";
import type { ChipToneRole } from "../../../../design-system/atoms/chip/roles/chip-tone-role.ts";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { MolMonthPicker } from "../../../../design-system/molecules/month-picker/mol-month-picker.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import {
  type AgendaEntry,
  OrgAgenda,
} from "../../../../design-system/organisms/agenda/org-agenda.tsx";
import {
  type EndlessScrollSection,
  OrgEndlessScroll,
} from "../../../../design-system/organisms/endless-scroll/org-endless-scroll.tsx";
import { germanHolidays } from "./german-holidays.ts";
import {
  type MonthGridChip,
  OrgMonthGrid,
} from "../../../../design-system/organisms/month-grid/org-month-grid.tsx";
import type { PageHeaderAction } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateFeed } from "../../../../design-system/templates/feed/template-feed.tsx";
import type {
  RecordPanelAction,
  RecordPanelMenu,
} from "../../../../design-system/organisms/record-panel/org-record-panel.tsx";
import { AtomToggleGroup } from "../../../../design-system/atoms/toggle-group/atom-toggle-group.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { eventsMessages } from "../messages/events-messages";
import type { EventPageState } from "./event-page-view";
import { EventPanelView } from "./event-panel-view";
import {
  type EventEditorState,
  EventEditor,
  type EventForm,
  EventManagement,
  type ManagedEvent,
} from "./events-view";

/**
 * A date of an event as the visitor may see it. Start and end are
 * in the instance's time zone; empty texts are not shown.
 */
export type OccurrenceItem = {
  readonly kind: "event";
  readonly id: string;
  /** The address of the event's page. */
  readonly href: string;
  readonly slug: string;
  /** Shows the event in the side panel. */
  readonly onOpen: () => void;
  readonly title: string;
  readonly start: ClockReading;
  readonly end: ClockReading;
  readonly isAllDay: boolean;
  readonly locationName: string;
  readonly dressCode: string;
  readonly visibility: "internal" | "public";
  readonly isCancelled: boolean;
  readonly isPast: boolean;
  /** The Kürzel of the Verbindlichkeit, empty without internal view. */
  readonly abbreviation: string;
};

/**
 * A date of another feature among the events, set back behind them. The
 * start is in the instance's time zone, and its end is not shown; empty
 * texts are not shown either.
 */
export type FurtherItem = {
  readonly kind: "further";
  readonly id: string;
  /** The address of its page. */
  readonly href: string;
  /** Shows it in the side panel of its feature. */
  readonly onOpen: () => void;
  readonly title: string;
  /** Who holds it; follows the title in the list. */
  readonly organizer: string;
  readonly start: ClockReading;
  readonly isAllDay: boolean;
  readonly locationName: string;
  readonly dressCode: string;
  readonly badges: readonly {
    readonly label: string;
    readonly tone: BadgeToneRole;
  }[];
  /** Ticks it in the calendar and says what the tick means. */
  readonly markLabel?: string;
  readonly isCancelled: boolean;
  readonly isPast: boolean;
};

/**
 * The dates of one day.
 */
export type OccurrenceDay = {
  readonly date: string;
  readonly occurrences: readonly (OccurrenceItem | FurtherItem)[];
};

/**
 * One month: loading, failed, or its days with dates. With marker, the
 * line for today stands before the date at index. further-failed is a
 * month of which only the further dates were asked for; with that notice,
 * a month shows its events without them.
 */
export type OccurrenceMonth = {
  readonly key: string;
  readonly year: number;
  /** From 1 for January. */
  readonly month: number;
  readonly content:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "further-failed" }
    | {
        readonly kind: "loaded";
        readonly notice?: "further-failed";
        readonly days: readonly OccurrenceDay[];
        readonly marker:
          | { readonly kind: "none" }
          | { readonly kind: "today"; readonly index: number };
      };
};

/**
 * What the page of the Verbindung's events shows.
 */
export type OccurrencesState = {
  readonly view: "list" | "calendar";
  readonly months: readonly OccurrenceMonth[];
  /** Today, YYYY-MM-DD, and the clock now, both in the instance's zone. */
  readonly today: {
    readonly date: string;
    readonly clock: ClockReading;
  };
  readonly canSeeInternal: boolean;
  /** Whether the page offers to create, change, and delete events. */
  readonly canManage: boolean;
  /**
   * Enters a date on a day, YYYY-MM-DD, of the kind the page's button
   * does: an event, or a further date for those who enter only these.
   */
  readonly onDayOpen?: (date: string) => void;
  readonly editor: EventEditorState;
  readonly currentYear: number;
  readonly currentMonth: number;
  /** The months of the first and the last event, once they are known. */
  readonly firstMonth?: { readonly year: number; readonly month: number };
  readonly lastMonth?: { readonly year: number; readonly month: number };
  /** The semester of the month in view, until the dates load unknown. */
  readonly semester:
    | { readonly kind: "loading" }
    | { readonly kind: "none" }
    | { readonly kind: "known"; readonly name: string };
  readonly scrollTo: { readonly key: string; readonly count: number };
  /** The event shown in the side panel, with the address of its page. */
  readonly panel:
    | { readonly kind: "closed" }
    | {
        readonly kind: "open";
        readonly href: string;
        readonly page: EventPageState;
        /** The actions on the event, for those who manage events. */
        readonly management:
          | { readonly kind: "none" }
          | { readonly kind: "manage"; readonly event: ManagedEvent };
      };
};

/** Whether the page shows the events, the further dates, or both. */
export type FurtherFilter = "all" | "events" | "further";

/**
 * What the page offers for dates of another feature beside the events,
 * which app places here: the filter with its texts, and the address of
 * the date open in the side panel of that feature. With create, the page
 * offers to enter one: behind the button for a new event, or as the
 * button for those who do not manage events. A click on a day of the
 * calendar with Alt held enters one too.
 */
export type FurtherControls = {
  readonly filter: FurtherFilter;
  readonly onFilterChange: (filter: FurtherFilter) => void;
  readonly filterLabels: {
    /** What the filter is for, for assistive technology. */
    readonly menu: string;
    readonly all: string;
    readonly events: string;
    readonly further: string;
  };
  /** Shows for a month without any while only they are shown. */
  readonly emptyText: string;
  /** Shows for a month whose further dates could not be loaded. */
  readonly failedText: string;
  readonly openHref?: string;
  readonly create?: {
    readonly label: string;
    readonly onPress: () => void;
    /** Enters one on a day, YYYY-MM-DD. */
    readonly onDayOpen: (date: string) => void;
  };
};

type Messages = (typeof eventsMessages)["de-DE"];

type Props = {
  state: OccurrencesState;
  further?: FurtherControls;
  onViewChange: (view: string) => void;
  onReachStart: () => void;
  onReachEnd: () => void;
  onPickMonth: (year: number, month: number) => void;
  onToday: () => void;
  onMonthInView: (key: string) => void;
  onClosePanel: () => void;
  /** Opens the page of the event in the side panel. */
  onOpenPage: () => void;
  onCreate: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onFormChange: (form: EventForm) => void;
  onVisibilityChange: (visibility: string) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/** Separates the semester from the month in view. */
const SEPARATOR = " · ";

/** Separates texts beside each other, such as time and place. */
const META_SEPARATOR = " · ";

/** Holds the height of a line of text that is still loading. */
const NO_BREAK_SPACE = "\u00a0";

/** The choices of the filter, in their order. */
const FILTERS = ["all", "events", "further"] as const;

/** The values of the two views in the view choice. */
const VIEWS = { list: "list", calendar: "calendar" } as const;

/**
 * The events of the Verbindung as an endless list or month calendar,
 * opened on the current month (PRD 007).
 */
export function OccurrencesView(props: Props): ReactElement {
  const messages = useMessages(eventsMessages);
  const occurrences = messages.occurrences;
  return (
    <TemplateFeed
      isHeaderSticky={true}
      header={{
        title: occurrences.title,
        description: semesterLine(props.state, messages),
        primaryAction: newAction(props, messages),
        controls: (
          <>
            {filterMenu(props.further)}
            {todayButton(props, messages)}
            <MolMonthPicker
              label={messages.time.monthTitle(
                props.state.currentMonth,
                props.state.currentYear,
              )}
              labelChoices={messages.time.monthsShort.map((_, index) =>
                messages.time.monthTitle(index + 1, props.state.currentYear),
              )}
              year={props.state.currentYear}
              month={props.state.currentMonth}
              monthNames={messages.time.monthsShort}
              previousYearLabel={occurrences.previousYear}
              nextYearLabel={occurrences.nextYear}
              appearance="secondary"
              first={props.state.firstMonth}
              last={props.state.lastMonth}
              onSelect={props.onPickMonth}
            />
            <AtomToggleGroup
              label={occurrences.views}
              options={[
                {
                  id: VIEWS.calendar,
                  label: occurrences.calendar,
                  glyph: glyphs.calendar,
                },
                {
                  id: VIEWS.list,
                  label: occurrences.list,
                  glyph: glyphs.list,
                },
              ]}
              selectedId={props.state.view}
              onChange={props.onViewChange}
            />
          </>
        ),
      }}
      content={
        <>
          <OrgEndlessScroll
            sections={props.state.months.map((month) =>
              section(month, props.state, props.further, messages),
            )}
            onReachStart={props.onReachStart}
            onReachEnd={props.onReachEnd}
            scrollTo={props.state.scrollTo}
            onSectionInView={props.onMonthInView}
          />
          {eventPanel(props, messages)}
          {editor(props)}
        </>
      }
    />
  );
}

/**
 * The semester and the month in view. The line is always there, so the
 * header keeps its height while the user scrolls.
 */
function semesterLine(state: OccurrencesState, messages: Messages): string {
  const month = messages.time.monthTitle(state.currentMonth, state.currentYear);
  switch (state.semester.kind) {
    case "loading":
      return NO_BREAK_SPACE;
    case "none":
      return `${messages.occurrences.noSemester}${SEPARATOR}${month}`;
    case "known":
      return `${state.semester.name}${SEPARATOR}${month}`;
  }
}

/**
 * Creating events is offered only to those who manage them, together with
 * the further dates the user may enter.
 */
function newAction(
  props: Props,
  messages: Messages,
): PageHeaderAction | undefined {
  const further = props.further?.create;
  const event = { label: messages.events.create, onPress: props.onCreate };
  switch (props.state.canManage) {
    case false:
      return further;
    case true:
      switch (typeof further) {
        case "undefined":
          return event;
        case "object":
          return {
            kind: "split",
            ...event,
            menuLabel: messages.occurrences.createFurther,
            groups: [
              [
                {
                  id: "further",
                  label: further.label,
                  onAction: further.onPress,
                },
              ],
            ],
          };
      }
  }
}

/** The dialogs that change events, for those who manage them. */
function editor(props: Props): ReactNode {
  switch (props.state.canManage) {
    case false:
      return null;
    case true:
      return (
        <EventEditor
          state={props.state.editor}
          onFormChange={props.onFormChange}
          onVisibilityChange={props.onVisibilityChange}
          onDialogSubmit={props.onDialogSubmit}
          onDialogClose={props.onDialogClose}
        />
      );
  }
}

/** The filter, for those who see further dates. */
function filterMenu(further: FurtherControls | undefined): ReactNode {
  switch (typeof further) {
    case "undefined":
      return null;
    case "object":
      return (
        <AtomChoiceMenu
          label={further.filterLabels.menu}
          glyph={glyphs.filter}
          options={FILTERS.map((id) => ({
            id,
            label: further.filterLabels[id],
          }))}
          selectedId={further.filter}
          onChange={further.onFilterChange}
        />
      );
  }
}

// "Heute" stays secondary: "Neuer Termin" is the page's one primary action.
function todayButton(props: Props, messages: Messages): ReactNode {
  return (
    <AtomButton
      label={messages.occurrences.today}
      appearance="secondary"
      onPress={props.onToday}
    />
  );
}

/**
 * The chosen event in a side panel, which grows into its own page; for
 * those who manage events also the actions that change it.
 */
function eventPanel(props: Props, messages: Messages): ReactNode {
  const panel = props.state.panel;
  switch (panel.kind) {
    case "closed":
      return null;
    case "open":
      return (
        <EventPanelView
          href={panel.href}
          page={panel.page}
          onClose={props.onClosePanel}
          onOpenPage={props.onOpenPage}
          primaryAction={editAction(panel.management, props, messages)}
          menu={panelMenu(panel.management, props, messages)}
          management={management(panel.management, props)}
        />
      );
  }
}

type Management = Extract<
  OccurrencesState["panel"],
  { kind: "open" }
>["management"];

function management(management: Management, props: Props): ReactNode {
  switch (management.kind) {
    case "none":
      return null;
    case "manage":
      return <EventManagement {...managementProps(management.event, props)} />;
  }
}

function editAction(
  management: Management,
  props: Props,
  messages: Messages,
): RecordPanelAction | undefined {
  switch (management.kind) {
    case "none":
      return undefined;
    case "manage":
      return { label: messages.common.edit, onPress: props.onEdit };
  }
}

function panelMenu(
  management: Management,
  props: Props,
  messages: Messages,
): RecordPanelMenu | undefined {
  switch (management.kind) {
    case "none":
      return undefined;
    case "manage":
      return {
        label: messages.events.actions(management.event.title),
        actions: [
          { label: messages.events.duplicate, onPress: props.onDuplicate },
          {
            label: messages.common.delete,
            onPress: props.onDelete,
            isDanger: true,
          },
        ],
      };
  }
}

function managementProps(event: ManagedEvent, props: Props) {
  return {
    event,
    state: props.state.editor,
    onDuplicate: props.onDuplicate,
    onDelete: props.onDelete,
  };
}

/** A month as the chosen view shows it. */
function section(
  month: OccurrenceMonth,
  state: OccurrencesState,
  further: FurtherControls | undefined,
  messages: Messages,
): EndlessScrollSection {
  switch (state.view) {
    case "list":
      return listSection(month, state, further, messages);
    case "calendar":
      return calendarSection(month, state, further, messages);
  }
}

function monthTitle(month: OccurrenceMonth, messages: Messages): string {
  return messages.time.monthTitle(month.month, month.year);
}

function listSection(
  month: OccurrenceMonth,
  state: OccurrencesState,
  further: FurtherControls | undefined,
  messages: Messages,
): EndlessScrollSection {
  const title = monthTitle(month, messages);
  return {
    key: month.key,
    content: (
      <>
        <AtomText text={title} font="title" element="h2" />
        {listContent(month, title, state, further, messages)}
      </>
    ),
  };
}

function listContent(
  month: OccurrenceMonth,
  title: string,
  state: OccurrencesState,
  further: FurtherControls | undefined,
  messages: Messages,
): ReactNode {
  const content = month.content;
  switch (content.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.common.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "further-failed":
      return furtherFailed(further);
    case "loaded":
      return (
        <>
          {monthNotice(content.notice, further)}
          <OrgAgenda
            label={title}
            emptyText={emptyText(further, messages)}
            entries={content.days.flatMap((day) =>
              day.occurrences.map((occurrence) =>
                agendaEntry(
                  occurrence,
                  state.canSeeInternal,
                  openHref(state.panel, further),
                  messages,
                ),
              ),
            )}
            marker={todayMarker(content.marker, state, messages)}
          />
        </>
      );
  }
}

function todayMarker(
  marker: Extract<OccurrenceMonth["content"], { kind: "loaded" }>["marker"],
  state: OccurrencesState,
  messages: Messages,
): { label: string; index: number } | undefined {
  switch (marker.kind) {
    case "none":
      return undefined;
    case "today":
      return {
        label: messages.occurrences.todayMarker(
          dayText(state.today.clock, messages.time, true),
        ),
        index: marker.index,
      };
  }
}

/** Says that the month misses the further dates, which failed to load. */
function monthNotice(
  notice: "further-failed" | undefined,
  further: FurtherControls | undefined,
): ReactNode {
  switch (notice) {
    case undefined:
      return null;
    case "further-failed":
      return furtherFailed(further);
  }
}

function furtherFailed(further: FurtherControls | undefined): ReactNode {
  switch (typeof further) {
    case "undefined":
      return null;
    case "object":
      return <MolNotice tone="danger" text={further.failedText} />;
  }
}

/** What a month without dates says, by what the filter shows. */
function emptyText(
  further: FurtherControls | undefined,
  messages: Messages,
): string {
  switch (typeof further) {
    case "undefined":
      return messages.occurrences.empty;
    case "object":
      return filteredEmptyText(further, messages);
  }
}

function filteredEmptyText(
  further: FurtherControls,
  messages: Messages,
): string {
  switch (further.filter) {
    case "all":
    case "events":
      return messages.occurrences.empty;
    case "further":
      return further.emptyText;
  }
}

/** The address of the event or further date open in a panel, or none. */
function openHref(
  panel: OccurrencesState["panel"],
  further: FurtherControls | undefined,
): string | undefined {
  switch (panel.kind) {
    case "closed":
      return further?.openHref;
    case "open":
      return panel.href;
  }
}

function agendaEntry(
  occurrence: OccurrenceItem | FurtherItem,
  canSeeInternal: boolean,
  selectedHref: string | undefined,
  messages: Messages,
): AgendaEntry {
  switch (occurrence.kind) {
    case "event":
      return eventEntry(occurrence, canSeeInternal, selectedHref, messages);
    case "further":
      return furtherEntry(occurrence, selectedHref, messages);
  }
}

/** "125. Stiftungsfest · KStV Rheno-Palatia Köln", without an end time. */
function furtherEntry(
  date: FurtherItem,
  selectedHref: string | undefined,
  messages: Messages,
): AgendaEntry {
  return {
    id: date.id,
    weekday: weekdayText(date.start, messages.time),
    day: String(date.start.day).padStart(2, "0"),
    title: joined(date.title, date.organizer),
    href: date.href,
    onOpen: date.onOpen,
    lines: [
      joined(startTime(date, messages.time), date.locationName),
      date.dressCode,
    ].filter((line) => line !== ""),
    badges: date.badges,
    isQuiet: true,
    isStruck: date.isCancelled,
    isMuted: date.isPast,
    isSelected: date.href === selectedHref,
  };
}

function startTime(date: FurtherItem, words: TimeWords): string {
  switch (date.isAllDay) {
    case true:
      return words.allDay;
    case false:
      return startText(date.start, words, false);
  }
}

function eventEntry(
  occurrence: OccurrenceItem,
  canSeeInternal: boolean,
  selectedHref: string | undefined,
  messages: Messages,
): AgendaEntry {
  const { start } = occurrence;
  return {
    id: occurrence.id,
    weekday: weekdayText(start, messages.time),
    day: String(start.day).padStart(2, "0"),
    title: occurrence.title,
    href: occurrence.href,
    onOpen: occurrence.onOpen,
    lines: [
      [hoursText(occurrence, messages.time), occurrence.locationName]
        .filter((part) => part !== "")
        .join(" · "),
      occurrence.dressCode,
    ].filter((line) => line !== ""),
    badges: badges(occurrence, canSeeInternal, messages),
    isStruck: occurrence.isCancelled,
    isMuted: occurrence.isPast,
    isSelected: occurrence.href === selectedHref,
  };
}

function badges(
  occurrence: OccurrenceItem,
  canSeeInternal: boolean,
  messages: Messages,
): readonly { label: string; tone: BadgeToneRole }[] {
  return [
    ...cancelledBadge(occurrence.isCancelled, messages),
    ...memberBadges(occurrence, canSeeInternal, messages),
  ];
}

function cancelledBadge(
  isCancelled: boolean,
  messages: Messages,
): readonly { label: string; tone: BadgeToneRole }[] {
  switch (isCancelled) {
    case false:
      return [];
    case true:
      return [{ label: messages.events.cancelledBadge, tone: "neutral" }];
  }
}

/** Öffentlich or intern and the Kürzel, which only members see. */
function memberBadges(
  occurrence: OccurrenceItem,
  canSeeInternal: boolean,
  messages: Messages,
): readonly { label: string; tone: BadgeToneRole }[] {
  switch (canSeeInternal) {
    case false:
      return [];
    case true:
      return [
        ...visibilityBadge(occurrence.visibility, messages),
        { label: occurrence.abbreviation, tone: "neutral" as const },
      ].filter((badge) => badge.label !== "");
  }
}

function visibilityBadge(
  visibility: OccurrenceItem["visibility"],
  messages: Messages,
): readonly { label: string; tone: BadgeToneRole }[] {
  switch (visibility) {
    case "public":
      return [{ label: messages.events.publicBadge, tone: "primary" }];
    case "internal":
      return [{ label: messages.occurrences.internalBadge, tone: "neutral" }];
  }
}

function calendarSection(
  month: OccurrenceMonth,
  state: OccurrencesState,
  further: FurtherControls | undefined,
  messages: Messages,
): EndlessScrollSection {
  const title = monthTitle(month, messages);
  return {
    key: month.key,
    content: (
      <>
        <AtomText text={title} font="title" element="h2" />
        {calendarContent(month, title, state, further, messages)}
      </>
    ),
  };
}

function calendarContent(
  month: OccurrenceMonth,
  title: string,
  state: OccurrencesState,
  further: FurtherControls | undefined,
  messages: Messages,
): ReactNode {
  const content = month.content;
  switch (content.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.common.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "further-failed":
      return furtherFailed(further);
    case "loaded":
      return (
        <>
          {monthNotice(content.notice, further)}
          <OrgMonthGrid
            label={title}
            year={month.year}
            month={month.month}
            weekdayNames={messages.time.weekdaysFromMonday}
            today={state.today.date}
            holidays={holidayNames(month.year, messages)}
            onDayOpen={state.onDayOpen}
            onDayOpenAlternative={further?.create?.onDayOpen}
            days={content.days.map((day) => ({
              date: day.date,
              chips: day.occurrences.map((occurrence) =>
                chip(occurrence, openHref(state.panel, further), messages.time),
              ),
            }))}
          />
        </>
      );
  }
}

function chip(
  occurrence: OccurrenceItem | FurtherItem,
  selectedHref: string | undefined,
  words: TimeWords,
): MonthGridChip {
  const entry = {
    id: occurrence.id,
    label: occurrence.title,
    href: occurrence.href,
    onOpen: occurrence.onOpen,
    isStruck: occurrence.isCancelled,
    isMuted: isFaded(occurrence),
    isSelected: occurrence.href === selectedHref,
  };
  switch (occurrence.kind) {
    case "event":
      return {
        ...entry,
        meta: chipMeta(occurrence, words),
        tone: visibilityTone(occurrence.visibility),
        isAllDay: occurrence.isAllDay,
      };
    case "further":
      return {
        ...entry,
        // Also "ganztägig": without the tint of an all-day event, so it
        // stays quiet.
        meta: joined(compactStartText(occurrence, words), occurrence.organizer),
        tone: "neutral",
        isQuiet: true,
        markLabel: occurrence.markLabel,
      };
  }
}

function holidayNames(
  year: number,
  messages: Messages,
): ReadonlyMap<string, string> {
  return new Map(
    [...germanHolidays(year)].map(([date, holiday]) => [
      date,
      messages.holidays[holiday],
    ]),
  );
}

/** "20 c.t. · Kneipsaal" below the title; an all-day entry has no time. */
function chipMeta(
  occurrence: OccurrenceItem,
  words: TimeWords,
): string | undefined {
  const time = compactStartText(occurrence, words);
  switch (occurrence.isAllDay) {
    case true:
      return undefined;
    case false:
      return joined(time, occurrence.locationName);
  }
}

/** Two texts beside each other, or the first alone without the second. */
function joined(text: string, addition: string): string {
  switch (addition === "") {
    case true:
      return text;
    case false:
      return `${text}${META_SEPARATOR}${addition}`;
  }
}

/** Called-off entries fade like past ones; their title is crossed out. */
function isFaded(occurrence: OccurrenceItem | FurtherItem): boolean {
  switch (occurrence.isCancelled) {
    case true:
      return true;
    case false:
      return occurrence.isPast;
  }
}

function visibilityTone(
  visibility: OccurrenceItem["visibility"],
): ChipToneRole {
  switch (visibility) {
    case "public":
      return "primary";
    case "internal":
      return "neutral";
  }
}
