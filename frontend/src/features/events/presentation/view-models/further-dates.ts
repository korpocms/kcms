import { wallClock } from "../../../../core/clock/public-api/wall-clock";
import {
  latestData,
  type Read,
  type ReadState,
} from "../../../../core/query/public-api/read";
import type { DayRangeEntry } from "../../domain/public-api/events-facade";
import type {
  FurtherControls,
  FurtherFilter,
  FurtherItem,
  OccurrenceDay,
  OccurrenceItem,
} from "../views/occurrences-view";
import { type MonthIndex, monthOfDay } from "./use-month-range";

/**
 * A date of another feature as that feature describes it, with its texts.
 * date is its day in the instance's time zone, YYYY-MM-DD; organizer, who
 * holds it, and the other texts may be empty.
 */
export type FurtherDate = Omit<FurtherItem, "kind" | "onOpen" | "start"> & {
  readonly slug: string;
  readonly date: string;
  readonly startsAt: string;
};

/**
 * The further dates of a range of days, by start, with the days of the
 * first and the last of all there are, null without any.
 */
export type FurtherDateList = {
  readonly dates: readonly FurtherDate[];
  readonly timeZone: string;
  readonly firstDay: string | null;
  readonly lastDay: string | null;
};

/**
 * Dates of another feature to show among the events. That feature loads
 * them and shows the open one in its own side panel: onOpen asks for the
 * one with the slug, onClose to make room for an event.
 */
export type FurtherDates = FurtherControls & {
  readonly read: (range: DayRangeEntry) => Read<FurtherDateList>;
  readonly onOpen: (slug: string) => void;
  readonly onClose: () => void;
};

/** A date of either kind with what orders it. */
export type DatedItem = {
  readonly date: string;
  readonly startsAt: string;
  readonly item: OccurrenceItem | FurtherItem;
};

/**
 * The dates of a month to show; notice says that further dates failed to
 * load.
 */
export type LoadedDates<Events> = {
  readonly kind: "loaded";
  readonly events: Events | undefined;
  readonly further: FurtherDateList | undefined;
  readonly notice: "further-failed" | undefined;
};

/**
 * What a month shows by the filter. Beside each other, the events never
 * wait for the further dates and stay when those fail to load.
 */
export function datesToShow<Events>(
  filter: FurtherFilter,
  events: ReadState<Events>,
  further: ReadState<FurtherDateList>,
):
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "further-failed" }
  | LoadedDates<Events> {
  const main = filter === "further" ? further : events;
  switch (main.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: filter === "further" ? "further-failed" : "failed" };
    case "loaded":
      return {
        kind: "loaded",
        events: filter === "further" ? undefined : latestData(events),
        further: filter === "events" ? undefined : latestData(further),
        notice:
          filter === "all" && further.kind === "failed"
            ? "further-failed"
            : undefined,
      };
  }
}

export function furtherItem(
  date: FurtherDate,
  timeZone: string,
  open: (slug: string) => void,
): FurtherItem {
  return {
    kind: "further",
    id: date.id,
    href: date.href,
    onOpen: () => open(date.slug),
    title: date.title,
    organizer: date.organizer,
    start: wallClock(date.startsAt, timeZone),
    isAllDay: date.isAllDay,
    locationName: date.locationName,
    dressCode: date.dressCode,
    badges: date.badges,
    markLabel: date.markLabel,
    isCancelled: date.isCancelled,
    isPast: date.isPast,
  };
}

/**
 * The dates by day and start. Of those that start together, the ones
 * listed first stay first, so events come before further dates.
 */
export function inOrder(items: readonly DatedItem[]): readonly DatedItem[] {
  return [...items].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      Date.parse(a.startsAt) - Date.parse(b.startsAt),
  );
}

/** The ordered dates grouped by their days. */
export function byDay(items: readonly DatedItem[]): readonly OccurrenceDay[] {
  const days: OccurrenceDay[] = [];
  for (const { date, item } of items) {
    const last = days.at(-1);
    if (last?.date === date) {
      days[days.length - 1] = {
        ...last,
        occurrences: [...last.occurrences, item],
      };
    } else {
      days.push({ date, occurrences: [item] });
    }
  }
  return days;
}

/**
 * The months of the first and the last date over all lists, which always
 * hold the current month.
 */
export function monthSpan(
  lists: readonly {
    readonly firstDay: string | null;
    readonly lastDay: string | null;
  }[],
  currentMonth: MonthIndex,
): { readonly first: MonthIndex; readonly last: MonthIndex } {
  const months = lists
    .flatMap((list) => [list.firstDay, list.lastDay])
    .filter((day) => day !== null)
    .map(monthOfDay);
  return {
    first: Math.min(currentMonth, ...months),
    last: Math.max(currentMonth, ...months),
  };
}
