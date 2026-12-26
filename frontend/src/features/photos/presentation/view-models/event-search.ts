/** How many events the upload panel offers at once. */
const SHOWN = 8;

/**
 * The events the upload panel offers. inSemester, if given, keeps only
 * the events of one semester. Without a query and without a semester the
 * latest events that have begun, newest first, as suggestions; with a
 * semester alone its events; with a query those whose title or first day
 * contains every word of it, such as "weihnacht 2021". Without the
 * suggestions, at most three times as many are offered.
 * events come newest first.
 */
export function eventsFor<
  T extends { readonly title: string; readonly firstDay: string },
>(
  events: readonly T[],
  query: string,
  today: string,
  inSemester?: (day: string) => boolean,
): { readonly events: readonly T[]; readonly isSuggestion: boolean } {
  const words = wordsOf(query);
  if (inSemester !== undefined) {
    return {
      events: events
        .filter(
          (event) =>
            inSemester(event.firstDay) &&
            matches(`${event.title} ${event.firstDay}`, words),
        )
        .slice(0, SHOWN * 3),
      isSuggestion: false,
    };
  }
  if (words.length === 0) {
    const begun = events.filter((event) => event.firstDay <= today);
    return {
      events: (begun.length > 0 ? begun : events).slice(0, SHOWN),
      isSuggestion: true,
    };
  }
  return {
    events: events
      .filter((event) => matches(`${event.title} ${event.firstDay}`, words))
      .slice(0, SHOWN * 3),
    isSuggestion: false,
  };
}

/** Whether the text contains every word, without regard to case. */
export function matches(text: string, words: readonly string[]): boolean {
  const lower = text.toLocaleLowerCase("de-DE");
  return words.every((word) => lower.includes(word));
}

/**
 * Where the words occur in the text, without regard to case, for the
 * emphasis of a match.
 */
export function rangesOf(
  text: string,
  words: readonly string[],
): readonly (readonly [number, number])[] {
  const lower = text.toLocaleLowerCase("de-DE");
  return words.flatMap((word) => {
    const ranges: [number, number][] = [];
    for (
      let start = lower.indexOf(word);
      start !== -1;
      start = lower.indexOf(word, start + word.length)
    ) {
      ranges.push([start, start + word.length]);
    }
    return ranges;
  });
}

/** The words of a search query. */
export function wordsOf(query: string): readonly string[] {
  return query
    .toLocaleLowerCase("de-DE")
    .split(/\s+/)
    .filter((word) => word !== "");
}

/** Today in the browser's time zone, in the form YYYY-MM-DD. */
export function todayOf(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
