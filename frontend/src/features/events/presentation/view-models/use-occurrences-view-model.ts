import { useState } from "react";
import {
  latestData,
  type ReadState,
} from "../../../../core/query/public-api/read";
import { useRead, useReads } from "../../../../core/query/public-api/use-read";
import type {
  EventPageEntry,
  EventsFacade,
  OccurrenceEntry,
  OccurrenceListEntry,
} from "../../domain/public-api/events-facade";
import { dayOf, wallClock } from "../../../../core/clock/public-api/wall-clock";
import type {
  FurtherDates,
  OccurrenceDay,
  OccurrenceItem,
  OccurrenceMonth,
  OccurrencesState,
} from "../views/occurrences-view";
import type { EventPageState } from "../views/event-page-view";
import { eventPageRead, occurrencesRead } from "./event-queries";
import { managedEvent, useEventEditor } from "./use-event-editor";
import { eventPageItem } from "./use-event-page-view-model";
import {
  chunksToLoad,
  type MonthChunk,
  monthKey,
  monthOfDay,
  useMonthRange,
  yearMonth,
} from "./use-month-range";

/** Where the app shows the page of an event. */
export const EVENT_PAGES = "/app/events/";

/**
 * The state and actions of the page of the Verbindung's events: the
 * months around the current one, loaded in chunks as the user scrolls,
 * and for those who manage events the dialogs that change them.
 * onOpenEvent opens the page of the event with the slug.
 */
export function useOccurrencesViewModel(
  facade: EventsFacade,
  onOpenEvent: (slug: string) => void,
  further: FurtherDates | undefined,
) {
  const [view, setView] = useState<OccurrencesState["view"]>("calendar");
  // The event shown in the side panel, by its slug.
  const [openSlug, setOpenSlug] = useState<string>();
  const page = useRead(
    openSlug === undefined ? null : eventPageRead(facade, openSlug),
  );
  const openPage = latestData(page) ?? null;
  const range = useMonthRange();
  // The month at the top of the view, which the month picker shows.
  const [shownMonth, setShownMonth] = useState<number>();
  const shown = shownMonth ?? range.currentMonth;
  const chunks = useChunks(facade, range.chunks, range.chunkOf(shown));
  const loaded = chunks.flatMap((chunk) => latestData(chunk) ?? []);
  const timeZone = loaded[0]?.timeZone ?? "UTC";
  const canSeeInternal = loaded[0]?.canSeeInternal ?? false;
  const canManage = loaded[0]?.canManage ?? false;
  const editor = useEventEditor(facade, {
    timeZone,
    onDeleted: () => setOpenSlug(undefined),
  });
  // Actions on the event in the side panel wait until its page is loaded.
  const withPage = (action: (page: EventPageEntry) => void) => (): void => {
    if (openPage !== null) {
      action(openPage);
    }
  };
  const now = new Date().toISOString();
  const today = dayOf(now, timeZone);
  // The page ends at the months of the first and the last event, but
  // always holds the current month; unknown until the first dates load.
  const span = loaded[0];
  const bounds =
    span === undefined
      ? undefined
      : {
          first: Math.min(
            span.firstDay === null
              ? range.currentMonth
              : monthOfDay(span.firstDay),
            range.currentMonth,
          ),
          last: Math.max(
            span.lastDay === null
              ? range.currentMonth
              : monthOfDay(span.lastDay),
            range.currentMonth,
          ),
        };
  const withinEvents = (month: number): boolean =>
    bounds === undefined || (month >= bounds.first && month <= bounds.last);
  const clamp = (month: number): number =>
    bounds === undefined
      ? month
      : Math.min(Math.max(month, bounds.first), bounds.last);
  const current = yearMonth(shown);
  // A month belongs to the semester its middle falls in.
  const middle = `${monthKey(shown)}-15`;
  const semester = loaded
    .flatMap((chunk) => chunk.semesters)
    .find(
      (entry) =>
        entry.startsOn <= middle &&
        (entry.endsOn === null || middle <= entry.endsOn),
    );

  const monthState = (month: number): OccurrenceMonth => {
    const chunk = chunks[range.chunkOf(month)];
    const base = { key: monthKey(month), ...yearMonth(month) };
    switch (chunk?.kind) {
      case undefined:
      case "idle":
      case "loading":
        return { ...base, content: { kind: "loading" } };
      case "failed":
        return { ...base, content: { kind: "failed" } };
      case "loaded":
        return { ...base, content: loadedMonth(month, chunk.data) };
    }
  };
  const loadedMonth = (
    month: number,
    list: OccurrenceListEntry,
  ): OccurrenceMonth["content"] => {
    const entries = list.occurrences.filter(
      (occurrence) => monthOfDay(occurrence.date) === month,
    );
    const upcoming = entries.findIndex((entry) => entry.date >= today);
    return {
      kind: "loaded",
      days: byDay(entries, list.timeZone, now, setOpenSlug),
      marker:
        monthOfDay(today) === month
          ? {
              kind: "today",
              index: upcoming === -1 ? entries.length : upcoming,
            }
          : { kind: "none" },
    };
  };
  const shownChunk = chunks[range.chunkOf(shown)] ?? NOT_ASKED;

  const state: OccurrencesState = {
    view,
    months: range.months.filter(withinEvents).map(monthState),
    today: { date: today, clock: wallClock(now, timeZone) },
    canSeeInternal,
    canManage,
    onDayOpen: canManage ? editor.createOn : undefined,
    editor: editor.state,
    currentYear: current.year,
    currentMonth: current.month,
    firstMonth: bounds === undefined ? undefined : yearMonth(bounds.first),
    lastMonth: bounds === undefined ? undefined : yearMonth(bounds.last),
    semester:
      latestData(shownChunk) === undefined
        ? { kind: "loading" }
        : semester === undefined
          ? { kind: "none" }
          : { kind: "known", name: semester.displayName },
    scrollTo: range.scrollTo,
    panel:
      openSlug === undefined
        ? { kind: "closed" }
        : {
            kind: "open",
            href: `${EVENT_PAGES}${openSlug}`,
            page: pageState(page),
            management:
              canManage && openPage !== null
                ? { kind: "manage", event: managedEvent(openPage) }
                : { kind: "none" },
          },
  };

  return {
    state,
    // Until the first dates load, it is unknown whether the user manages
    // events, which decides where the page offers further dates.
    further: chunks.some(
      (chunk) => chunk.kind === "loaded" || chunk.kind === "failed",
    )
      ? further
      : undefined,
    onViewChange: (next: string) =>
      setView(next === "calendar" ? "calendar" : "list"),
    onReachStart: () => {
      if (bounds === undefined || (range.months[0] ?? 0) > bounds.first) {
        range.extendStart();
      }
    },
    onReachEnd: () => {
      if (bounds === undefined || (range.months.at(-1) ?? 0) < bounds.last) {
        range.extendEnd();
      }
    },
    onPickMonth: (year: number, month: number) =>
      range.jumpTo(clamp(year * 12 + month - 1)),
    onToday: () => range.jumpTo(range.currentMonth),
    onMonthInView: (key: string) => setShownMonth(monthOfDay(`${key}-01`)),
    onClosePanel: () => setOpenSlug(undefined),
    onOpenPage: () => {
      if (openSlug !== undefined) {
        onOpenEvent(openSlug);
      }
    },
    onCreate: editor.create,
    onEdit: withPage(editor.edit),
    onDuplicate: withPage(editor.duplicate),
    onDelete: withPage(editor.remove),
    onFormChange: editor.onFormChange,
    onVisibilityChange: editor.onVisibilityChange,
    onDialogSubmit: editor.onDialogSubmit,
    onDialogClose: editor.onDialogClose,
  };
}

const NOT_ASKED = { kind: "idle" } as const;

/**
 * The dates of each chunk. Only the chunks around the one at centre load,
 * so a jump to another month cancels those it skips; they are idle until
 * they come close. A chunk that has loaded stays.
 */
function useChunks(
  facade: EventsFacade,
  chunks: readonly MonthChunk[],
  centre: number,
): readonly ReadState<OccurrenceListEntry>[] {
  // The chunks that have loaded, by their first day.
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const asked = chunksToLoad(chunks, centre, kept);
  const states = useReads(asked.map((chunk) => occurrencesRead(facade, chunk)));
  const byFirstDay = new Map(
    states.map((state, index) => [asked[index]?.from, state]),
  );
  const added = asked.filter(
    ({ from }) =>
      !kept.has(from) &&
      latestData(byFirstDay.get(from) ?? NOT_ASKED) !== undefined,
  );
  if (added.length > 0) {
    setKept(new Set([...kept, ...added.map(({ from }) => from)]));
  }
  return chunks.map(({ from }) => byFirstDay.get(from) ?? NOT_ASKED);
}

/** An event the list shows can only be missing if it was just deleted. */
export function pageState(
  page: ReadState<EventPageEntry | null>,
): EventPageState {
  switch (page.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return page.data === null
        ? { kind: "failed" }
        : { kind: "loaded", event: eventPageItem(page.data) };
  }
}

/** A date of an event as the views show it, in the instance's time zone. */
export function occurrenceItem(
  occurrence: OccurrenceEntry,
  timeZone: string,
  now: string,
  open: (slug: string) => void,
): OccurrenceItem {
  return {
    id: `${occurrence.eventId}|${occurrence.date}`,
    slug: occurrence.slug,
    onOpen: () => open(occurrence.slug),
    href: `${EVENT_PAGES}${occurrence.slug}`,
    title: occurrence.title,
    start: wallClock(occurrence.startsAt, timeZone),
    end: wallClock(occurrence.endsAt, timeZone),
    isAllDay: occurrence.isAllDay,
    locationName: occurrence.locationName,
    dressCode: occurrence.dressCode,
    visibility: occurrence.isPublic ? "public" : "internal",
    isCancelled: occurrence.isCancelled,
    // An all-day event ends at the start of its last day, so it is past
    // only once that day is over.
    isPast: occurrence.isAllDay
      ? dayOf(occurrence.endsAt, timeZone) < dayOf(now, timeZone)
      : Date.parse(occurrence.endsAt) < Date.parse(now),
    abbreviation: occurrence.obligation?.abbreviation ?? "",
  };
}

/** The dates arrive by start, so the days follow in order. */
function byDay(
  entries: readonly OccurrenceEntry[],
  timeZone: string,
  now: string,
  open: (slug: string) => void,
): OccurrenceDay[] {
  const days: OccurrenceDay[] = [];
  for (const entry of entries) {
    const occurrence = occurrenceItem(entry, timeZone, now, open);
    const last = days.at(-1);
    if (last?.date === entry.date) {
      days[days.length - 1] = {
        ...last,
        occurrences: [...last.occurrences, occurrence],
      };
    } else {
      days.push({ date: entry.date, occurrences: [occurrence] });
    }
  }
  return days;
}
