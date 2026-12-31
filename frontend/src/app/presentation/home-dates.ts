/** What orders a date: its day, YYYY-MM-DD, and its start, a timestamp. */
type Dated = { readonly date: string; readonly startsAt: string };

/** A coming date of the start page: an event or an own Chargiertermin. */
export type ComingDate<Event, Own> =
  | { readonly kind: "event"; readonly date: Event }
  | { readonly kind: "own"; readonly date: Own };

const MAX_UPCOMING = 5;

/**
 * The events and the user's own Chargiertermine that are not past, by day
 * and start. Of those that start together, the events come first.
 */
export function comingDates<
  Event extends Dated,
  Own extends Dated & { readonly isPast: boolean },
>(
  events: readonly Event[],
  own: readonly Own[],
): readonly ComingDate<Event, Own>[] {
  return [
    ...events.map((date) => ({ kind: "event" as const, date })),
    ...own
      .filter((date) => !date.isPast)
      .map((date) => ({ kind: "own" as const, date })),
  ].sort(
    (a, b) =>
      a.date.date.localeCompare(b.date.date) ||
      Date.parse(a.date.startsAt) - Date.parse(b.date.startsAt),
  );
}

/**
 * The entries of a timeline, newest first: the five after today that are
 * nearest to it, and those up to today.
 */
export function aroundToday<Entry extends { readonly day: string }>(
  entries: readonly Entry[],
  today: string,
): { readonly upcoming: readonly Entry[]; readonly past: readonly Entry[] } {
  const sorted = [...entries].sort((a, b) => b.day.localeCompare(a.day));
  return {
    // Newest first, so the upcoming entries nearest to today come last.
    upcoming: sorted.filter((entry) => entry.day > today).slice(-MAX_UPCOMING),
    past: sorted.filter((entry) => entry.day <= today),
  };
}
