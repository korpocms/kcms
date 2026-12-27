import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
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
import { OrgMonthGrid } from "../../../../design-system/organisms/month-grid/org-month-grid.tsx";
import type { PageHeaderAction } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateFeed } from "../../../../design-system/templates/feed/template-feed.tsx";
import {
  OrgRecordPanel,
  type RecordPanelAction,
  type RecordPanelMenu,
} from "../../../../design-system/organisms/record-panel/org-record-panel.tsx";
import { AtomToggleGroup } from "../../../../design-system/atoms/toggle-group/atom-toggle-group.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { eventsMessages } from "../messages/events-messages";
import {
  EventPageDetails,
  type EventPageState,
  eventLeading,
} from "./event-page-view";
import {
  type EventEditorState,
  EventEditor,
  type EventForm,
  EventManagement,
  type ManagedEvent,
} from "./events-view";
import {
  compactStartText,
  dayText,
  endText,
  startText,
  type TimeWords,
  wallClock,
  weekdayText,
} from "./event-time";

/**
 * A date of an event as the visitor may see it. Start and end are UTC
 * timestamps, shown in timeZone; empty texts are not shown.
 */
export type OccurrenceItem = {
  readonly id: string;
  /** The address of the event's page. */
  readonly href: string;
  readonly slug: string;
  /** Shows the event in the side panel. */
  readonly onOpen: () => void;
  readonly title: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly timeZone: string;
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
 * The dates of one day.
 */
export type OccurrenceDay = {
  readonly date: string;
  readonly occurrences: readonly OccurrenceItem[];
};

/**
 * One month: loading, failed, or its days with dates. With marker, the
 * line for today stands before the date at index.
 */
export type OccurrenceMonth = {
  readonly key: string;
  readonly year: number;
  /** From 1 for January. */
  readonly month: number;
  readonly content:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | {
        readonly kind: "loaded";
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
  /** Today, YYYY-MM-DD, and now as a UTC timestamp in the instance zone. */
  readonly today: {
    readonly date: string;
    readonly now: string;
    readonly timeZone: string;
  };
  readonly canSeeInternal: boolean;
  /** Whether the page offers to create, change, and delete events. */
  readonly canManage: boolean;
  /** Creates an event on a day, YYYY-MM-DD; only for those who manage. */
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

type Messages = (typeof eventsMessages)["de-DE"];

type Props = {
  state: OccurrencesState;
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

/** Separates time and place in a calendar entry. */
const META_SEPARATOR = " · ";

/** Holds the height of a line of text that is still loading. */
const NO_BREAK_SPACE = "\u00a0";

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
        primaryAction: newEventAction(props, messages),
        controls: (
          <>
            {todayButton(props, messages)}
            <MolMonthPicker
              label={messages.events.monthTitle(
                props.state.currentMonth,
                props.state.currentYear,
              )}
              labelChoices={messages.time.monthsShort.map((_, index) =>
                messages.events.monthTitle(index + 1, props.state.currentYear),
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
              section(month, props.state, messages),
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
  const month = messages.events.monthTitle(
    state.currentMonth,
    state.currentYear,
  );
  switch (state.semester.kind) {
    case "loading":
      return NO_BREAK_SPACE;
    case "none":
      return `${messages.occurrences.noSemester}${SEPARATOR}${month}`;
    case "known":
      return `${state.semester.name}${SEPARATOR}${month}`;
  }
}

/** Creating events is offered only to those who manage them. */
function newEventAction(
  props: Props,
  messages: Messages,
): PageHeaderAction | undefined {
  switch (props.state.canManage) {
    case false:
      return undefined;
    case true:
      return { label: messages.events.create, onPress: props.onCreate };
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
        <OrgRecordPanel
          isOpen={true}
          title={panelTitle(panel.page, messages)}
          leading={eventLeading(panel.page, messages)}
          recordKey={panel.href}
          closeLabel={messages.events.closeDetail}
          onClose={props.onClosePanel}
          expand={{
            label: messages.occurrences.openPage,
            onExpand: props.onOpenPage,
          }}
          primaryAction={editAction(panel.management, props, messages)}
          menu={panelMenu(panel.management, props, messages)}
        >
          {panelContent(panel.page, panel.management, props)}
        </OrgRecordPanel>
      );
  }
}

type Management = Extract<
  OccurrencesState["panel"],
  { kind: "open" }
>["management"];

function panelContent(
  page: EventPageState,
  management: Management,
  props: Props,
): ReactNode {
  switch (management.kind) {
    case "none":
      return <EventPageDetails state={page} />;
    case "manage":
      return (
        <>
          <EventPageDetails state={page} />
          <EventManagement {...managementProps(management.event, props)} />
        </>
      );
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

function panelTitle(page: EventPageState, messages: Messages): string {
  switch (page.kind) {
    case "loading":
      return messages.common.loading;
    case "failed":
      return messages.occurrences.title;
    case "loaded":
      return page.event.title;
  }
}

/** A month as the chosen view shows it. */
function section(
  month: OccurrenceMonth,
  state: OccurrencesState,
  messages: Messages,
): EndlessScrollSection {
  switch (state.view) {
    case "list":
      return listSection(month, state, messages);
    case "calendar":
      return calendarSection(month, state, messages);
  }
}

function monthTitle(month: OccurrenceMonth, messages: Messages): string {
  return messages.events.monthTitle(month.month, month.year);
}

function listSection(
  month: OccurrenceMonth,
  state: OccurrencesState,
  messages: Messages,
): EndlessScrollSection {
  const title = monthTitle(month, messages);
  return {
    key: month.key,
    content: (
      <>
        <AtomText text={title} font="title" element="h2" />
        {listContent(month, title, state, messages)}
      </>
    ),
  };
}

function listContent(
  month: OccurrenceMonth,
  title: string,
  state: OccurrencesState,
  messages: Messages,
): ReactNode {
  const content = month.content;
  switch (content.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.common.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "loaded":
      return (
        <OrgAgenda
          label={title}
          emptyText={messages.occurrences.empty}
          entries={content.days.flatMap((day) =>
            day.occurrences.map((occurrence) =>
              agendaEntry(
                occurrence,
                state.canSeeInternal,
                openHref(state.panel),
                messages,
              ),
            ),
          )}
          marker={todayMarker(content.marker, state, messages)}
        />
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
          dayText(
            wallClock(state.today.now, state.today.timeZone),
            messages.time,
            true,
          ),
        ),
        index: marker.index,
      };
  }
}

/** The address of the event open in the panel, or none. */
function openHref(panel: OccurrencesState["panel"]): string | undefined {
  switch (panel.kind) {
    case "closed":
      return undefined;
    case "open":
      return panel.href;
  }
}

function agendaEntry(
  occurrence: OccurrenceItem,
  canSeeInternal: boolean,
  selectedHref: string | undefined,
  messages: Messages,
): AgendaEntry {
  const start = wallClock(occurrence.startsAt, occurrence.timeZone);
  return {
    id: occurrence.id,
    weekday: weekdayText(start, messages.time),
    day: String(start.day).padStart(2, "0"),
    title: occurrence.title,
    href: occurrence.href,
    onOpen: occurrence.onOpen,
    lines: [
      [timeText(occurrence, messages.time), occurrence.locationName]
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

/** "20 Uhr c.t. bis 23 Uhr", or "ganztägig". */
function timeText(occurrence: OccurrenceItem, words: TimeWords): string {
  switch (occurrence.isAllDay) {
    case true:
      return words.allDay;
    case false:
      return `${startText(wallClock(occurrence.startsAt, occurrence.timeZone), words, false)} ${words.until} ${endText(wallClock(occurrence.endsAt, occurrence.timeZone), words)}`;
  }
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
  messages: Messages,
): EndlessScrollSection {
  const title = monthTitle(month, messages);
  return {
    key: month.key,
    content: (
      <>
        <AtomText text={title} font="title" element="h2" />
        {calendarContent(month, title, state, messages)}
      </>
    ),
  };
}

function calendarContent(
  month: OccurrenceMonth,
  title: string,
  state: OccurrencesState,
  messages: Messages,
): ReactNode {
  const content = month.content;
  switch (content.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.common.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "loaded":
      return (
        <OrgMonthGrid
          label={title}
          year={month.year}
          month={month.month}
          weekdayNames={messages.time.weekdaysFromMonday}
          today={state.today.date}
          holidays={holidayNames(month.year, messages)}
          onDayOpen={state.onDayOpen}
          days={content.days.map((day) => ({
            date: day.date,
            chips: day.occurrences.map((occurrence) => ({
              id: occurrence.id,
              label: occurrence.title,
              meta: chipMeta(occurrence, messages.time),
              href: occurrence.href,
              onOpen: occurrence.onOpen,
              tone: visibilityTone(occurrence.visibility),
              isAllDay: occurrence.isAllDay,
              isStruck: occurrence.isCancelled,
              isMuted: isFaded(occurrence),
              isSelected: occurrence.href === openHref(state.panel),
            })),
          }))}
        />
      );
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
      return withPlace(time, occurrence.locationName);
  }
}

function withPlace(time: string, place: string): string {
  switch (place === "") {
    case true:
      return time;
    case false:
      return `${time}${META_SEPARATOR}${place}`;
  }
}

/** Called-off entries fade like past ones; their title is crossed out. */
function isFaded(occurrence: OccurrenceItem): boolean {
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
