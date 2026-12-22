import { useQueries, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type {
  EventPageEntry,
  EventsFacade,
  OccurrenceEntry,
} from "../../domain/public-api/events-facade";
import { dayOf } from "../views/event-time";
import type {
  OccurrenceDay,
  OccurrenceItem,
  OccurrenceMonth,
  OccurrencesState,
} from "../views/occurrences-view";
import type { EventPageState } from "../views/event-page-view";
import { eventPageQuery, occurrencesQuery } from "./event-queries";
import { managedEvent, useEventEditor } from "./use-event-editor";
import { eventPageItem } from "./use-event-page-view-model";
import {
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
 */
export function useOccurrencesViewModel(facade: EventsFacade) {
  const [view, setView] = useState<OccurrencesState["view"]>("calendar");
  // The event shown in the side panel, by its slug.
  const [openSlug, setOpenSlug] = useState<string>();
  const page = useQuery({
    ...eventPageQuery(facade, openSlug ?? ""),
    enabled: openSlug !== undefined,
  });
  const range = useMonthRange();
  // The month at the top of the view, which the month picker shows.
  const [shownMonth, setShownMonth] = useState<number>();
  const chunks = useQueries({
    queries: range.chunks.map((chunk) => occurrencesQuery(facade, chunk)),
  });
  const loaded = chunks.flatMap((chunk) =>
    chunk.data === undefined ? [] : [chunk.data],
  );
  const timeZone = loaded[0]?.timeZone ?? "UTC";
  const canSeeInternal = loaded[0]?.canSeeInternal ?? false;
  const canManage = loaded[0]?.canManage ?? false;
  const editor = useEventEditor(facade, {
    timeZone,
    onDeleted: () => setOpenSlug(undefined),
  });
  // Actions on the event in the side panel wait until its page is loaded.
  const withPage = (action: (page: EventPageEntry) => void) => (): void => {
    if (page.data !== undefined && page.data !== null) {
      action(page.data);
    }
  };
  const withPageAndDay =
    (action: (page: EventPageEntry, date: string) => void) =>
    (date: string): void => {
      if (page.data !== undefined && page.data !== null) {
        action(page.data, date);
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
  const shown = shownMonth ?? range.currentMonth;
  const current = yearMonth(shown);
  // A month belongs to the semester its middle falls in.
  const middle = `${monthKey(shown)}-15`;
  const semester = loaded
    .flatMap((chunk) => chunk.semesters)
    .find((entry) => entry.startsOn <= middle && middle <= entry.endsOn);

  const monthState = (month: number): OccurrenceMonth => {
    const chunk = chunks[range.chunkOf(month)];
    const base = { key: monthKey(month), ...yearMonth(month) };
    if (chunk === undefined || chunk.isPending) {
      return { ...base, content: { kind: "loading" } };
    }
    if (chunk.isError) {
      return { ...base, content: { kind: "failed" } };
    }
    const entries = chunk.data.occurrences.filter(
      (occurrence) => monthOfDay(occurrence.date) === month,
    );
    const upcoming = entries.findIndex((entry) => entry.date >= today);
    return {
      ...base,
      content: {
        kind: "loaded",
        days: byDay(entries, chunk.data.timeZone, now, setOpenSlug),
        marker:
          monthOfDay(today) === month
            ? {
                kind: "today",
                index: upcoming === -1 ? entries.length : upcoming,
              }
            : { kind: "none" },
      },
    };
  };

  const state: OccurrencesState = {
    view,
    months: range.months.filter(withinEvents).map(monthState),
    today: { date: today, now, timeZone },
    canSeeInternal,
    canManage,
    editor: editor.state,
    currentYear: current.year,
    currentMonth: current.month,
    isThisMonth: shown === range.currentMonth,
    firstMonth: bounds === undefined ? undefined : yearMonth(bounds.first),
    lastMonth: bounds === undefined ? undefined : yearMonth(bounds.last),
    semester:
      chunks[range.chunkOf(shown)]?.data === undefined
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
              canManage && page.data !== undefined && page.data !== null
                ? { kind: "manage", event: managedEvent(page.data) }
                : { kind: "none" },
          },
  };

  return {
    state,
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
    onCreate: editor.create,
    onEdit: withPage(editor.edit),
    onDuplicate: withPage(editor.duplicate),
    onDelete: withPage(editor.remove),
    onSkip: withPage(editor.skip),
    onCancelDate: withPage(editor.cancelDate),
    onUnskip: withPageAndDay(editor.unskip),
    onUncancel: withPageAndDay(editor.uncancel),
    onFormChange: editor.onFormChange,
    onVisibilityChange: editor.onVisibilityChange,
    onFrequencyChange: editor.onFrequencyChange,
    onDialogDateChange: editor.onDialogDateChange,
    onDialogSubmit: editor.onDialogSubmit,
    onDialogClose: editor.onDialogClose,
  };
}

/** An event the list shows can only be missing if it was just deleted. */
function pageState(page: {
  isPending: boolean;
  isError: boolean;
  data: EventPageEntry | null | undefined;
}): EventPageState {
  if (page.isPending) {
    return { kind: "loading" };
  }
  if (page.isError || page.data === null || page.data === undefined) {
    return { kind: "failed" };
  }
  return { kind: "loaded", event: eventPageItem(page.data) };
}

function item(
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
    startsAt: occurrence.startsAt,
    endsAt: occurrence.endsAt,
    timeZone,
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
    const occurrence = item(entry, timeZone, now, open);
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
