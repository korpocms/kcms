import { useState } from "react";
import {
  latestData,
  type Read,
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
  FurtherFilter,
  OccurrenceItem,
  OccurrenceMonth,
  OccurrencesState,
} from "../views/occurrences-view";
import type { EventPageState } from "../views/event-page-view";
import { eventPageRead, occurrencesRead } from "./event-queries";
import {
  byDay,
  datesToShow,
  type FurtherDates,
  furtherItem,
  inOrder,
  type LoadedDates,
  monthSpan,
} from "./further-dates";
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
 * onOpenEvent opens the page of the event with the slug. With further,
 * its dates join the events, as its filter says; they load for the same
 * months and never keep the events waiting.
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
  const chunks = useChunks(
    (days) => occurrencesRead(facade, days),
    range.chunks,
    range.chunkOf(shown),
  );
  const loaded = chunks.flatMap((chunk) => latestData(chunk) ?? []);
  // They load whatever the filter shows, so the page keeps its length
  // when it changes.
  const furtherChunks = useChunks(
    further?.read,
    range.chunks,
    range.chunkOf(shown),
  );
  const furtherLoaded = furtherChunks.flatMap(
    (chunk) => latestData(chunk) ?? [],
  );
  const filter: FurtherFilter = further?.filter ?? "events";
  const timeZone = loaded[0]?.timeZone ?? furtherLoaded[0]?.timeZone ?? "UTC";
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
  // An event and a further date are never open at once.
  const openEvent = (slug: string): void => {
    further?.onClose();
    setOpenSlug(slug);
  };
  const openFurther = (slug: string): void => {
    setOpenSlug(undefined);
    further?.onOpen(slug);
  };
  // The page ends at the months of the first and the last date, but
  // always holds the current month; unknown until the first dates load.
  const span = loaded[0];
  const waitsForFurther =
    further !== undefined &&
    furtherLoaded.length === 0 &&
    !furtherChunks.some((chunk) => chunk.kind === "failed");
  const bounds =
    span === undefined || waitsForFurther
      ? undefined
      : monthSpan([span, ...furtherLoaded.slice(0, 1)], range.currentMonth);
  const withinSpan = (month: number): boolean =>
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
    const index = range.chunkOf(month);
    const base = { key: monthKey(month), ...yearMonth(month) };
    const events = chunks[index] ?? NOT_ASKED;
    const others = furtherChunks[index] ?? NOT_ASKED;
    const shownDates = datesToShow(filter, events, others);
    switch (shownDates.kind) {
      case "loading":
      case "failed":
      case "further-failed":
        return { ...base, content: { kind: shownDates.kind } };
      case "loaded":
        return { ...base, content: loadedMonth(month, shownDates) };
    }
  };
  const loadedMonth = (
    month: number,
    { events, further: others, notice }: LoadedDates<OccurrenceListEntry>,
  ): OccurrenceMonth["content"] => {
    const items = inOrder(
      [
        ...(events?.occurrences ?? []).map((occurrence) => ({
          date: occurrence.date,
          startsAt: occurrence.startsAt,
          item: occurrenceItem(occurrence, timeZone, now, openEvent),
        })),
        ...(others?.dates ?? []).map((date) => ({
          date: date.date,
          startsAt: date.startsAt,
          item: furtherItem(date, timeZone, openFurther),
        })),
      ].filter(({ date }) => monthOfDay(date) === month),
    );
    const upcoming = items.findIndex(({ date }) => date >= today);
    return {
      kind: "loaded",
      notice,
      days: byDay(items),
      marker:
        monthOfDay(today) === month
          ? {
              kind: "today",
              index: upcoming === -1 ? items.length : upcoming,
            }
          : { kind: "none" },
    };
  };
  const shownChunk = chunks[range.chunkOf(shown)] ?? NOT_ASKED;

  // Until the first events load, it is unknown whether the user manages
  // events, which decides where the page offers a further date.
  const offered =
    further === undefined ||
    chunks.some((chunk) => chunk.kind === "loaded" || chunk.kind === "failed")
      ? further
      : { ...further, create: undefined };

  const state: OccurrencesState = {
    view,
    months: range.months.filter(withinSpan).map(monthState),
    today: { date: today, clock: wallClock(now, timeZone) },
    canSeeInternal,
    canManage,
    onDayOpen: canManage ? editor.createOn : offered?.create?.onDayOpen,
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
    further: offered,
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
 * The dates of each chunk, or idle ones without a read. Only the chunks
 * around the one at centre load, so a jump to another month cancels those
 * it skips; they are idle until they come close. A chunk that has loaded
 * stays.
 */
function useChunks<Data>(
  read: ((chunk: MonthChunk) => Read<Data>) | undefined,
  chunks: readonly MonthChunk[],
  centre: number,
): readonly ReadState<Data>[] {
  // The chunks that have loaded, by their first day.
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const asked = read === undefined ? [] : chunksToLoad(chunks, centre, kept);
  const states = useReads(
    read === undefined ? [] : asked.map((chunk) => read(chunk)),
  );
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
    kind: "event",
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
