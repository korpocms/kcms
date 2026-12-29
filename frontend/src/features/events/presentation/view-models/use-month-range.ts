import { useState } from "react";

/** How many months one request loads. */
const CHUNK = 3;

/**
 * How many chunks load on either side of the month in view: enough to
 * fill a high screen even with months without events.
 */
const CHUNKS_AROUND = 3;

/** The day range of one request, both YYYY-MM-DD, without its end. */
export type MonthChunk = { readonly from: string; readonly to: string };

/**
 * A month as a count of months since year 0, so neighbours differ by one.
 */
export type MonthIndex = number;

/** The month of a day, YYYY-MM-DD. */
export function monthOfDay(date: string): MonthIndex {
  const [year = 0, month = 1] = date.split("-").map(Number);
  return year * 12 + month - 1;
}

/** The year and month, from 1, of a month. */
export function yearMonth(index: MonthIndex): { year: number; month: number } {
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** The key of a month, such as 2026-12. */
export function monthKey(index: MonthIndex): string {
  const { year, month } = yearMonth(index);
  return `${year}-${String(month).padStart(2, "0")}`;
}

/** The first day of a month, YYYY-MM-DD. */
export function firstDay(index: MonthIndex): string {
  return `${monthKey(index)}-01`;
}

/**
 * The chunks to load: those around the one at centre, the closest first,
 * and those kept, by their first day.
 */
export function chunksToLoad(
  chunks: readonly MonthChunk[],
  centre: number,
  kept: ReadonlySet<string>,
): readonly MonthChunk[] {
  return chunks
    .map((chunk, index) => ({ chunk, distance: Math.abs(index - centre) }))
    .filter(
      ({ chunk, distance }) =>
        distance <= CHUNKS_AROUND || kept.has(chunk.from),
    )
    .sort((a, b) => a.distance - b.distance)
    .map(({ chunk }) => chunk);
}

/** Today where the user is; month boundaries only pick what loads first. */
function thisMonth(): MonthIndex {
  const now = new Date();
  return now.getFullYear() * 12 + now.getMonth();
}

/**
 * The months shown by an endless list or calendar: it opens on the
 * current month and grows by CHUNK months at either end. Each chunk is
 * the day range of one request; chunksToLoad() says which to load.
 * scrollTo asks the view to bring a month to the top; each jump counts
 * up.
 */
export function useMonthRange() {
  const [range, setRange] = useState(() => {
    const first = thisMonth();
    return { first, last: first + CHUNK - 1 };
  });
  const [scrollTo, setScrollTo] = useState(() => ({
    key: monthKey(range.first),
    count: 1,
  }));
  const months: MonthIndex[] = [];
  for (let month = range.first; month <= range.last; month++) {
    months.push(month);
  }
  return {
    months,
    chunks: months
      .filter((month) => (month - range.first) % CHUNK === 0)
      .map((month) => ({ from: firstDay(month), to: firstDay(month + CHUNK) })),
    currentMonth: thisMonth(),
    /** The index in chunks of the chunk that holds a shown month. */
    chunkOf: (month: MonthIndex) => Math.floor((month - range.first) / CHUNK),
    scrollTo,
    extendStart: () =>
      setRange((last) => ({ ...last, first: last.first - CHUNK })),
    extendEnd: () => setRange((last) => ({ ...last, last: last.last + CHUNK })),
    /** Shows a month, adding the chunks up to it, and scrolls to it. */
    jumpTo: (month: MonthIndex) => {
      setRange((last) => ({
        first:
          last.first -
          Math.max(0, Math.ceil((last.first - month) / CHUNK)) * CHUNK,
        last:
          last.last +
          Math.max(0, Math.ceil((month - last.last) / CHUNK)) * CHUNK,
      }));
      setScrollTo((last) => ({ key: monthKey(month), count: last.count + 1 }));
    },
  };
}
