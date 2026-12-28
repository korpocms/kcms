import { defineCatalog } from "./catalog";

/**
 * The words every search and filter bar shares, in the shape of the
 * design system's props: the shortcut that focuses the search, the name
 * of its suggestions, and the filter's button, sections, tags, and
 * reset. A feature's catalogue takes them in as search, so every bar
 * says the same.
 */
export type SearchLabels = {
  readonly shortcut: { readonly apple: string; readonly other: string };
  readonly suggestions: string;
  /** The heading of the suggestions that filter by a section, such as "Filtern nach Status". */
  readonly filterBy: (title: string) => string;
  /** The heading of the suggestions that complete the typed word. */
  readonly complete: string;
  /** The value of a filter's tag while it has no value, such as "Semester: Alle". */
  readonly choose: string;
  readonly filter: {
    readonly label: string;
    readonly selectAll: string;
    readonly only: string;
    /** The search of a long option list and the button that shows its rest. */
    readonly optionSearch: {
      readonly label: (title: string) => string;
      readonly more: (count: number) => string;
    };
    /** The two sort directions, such as "Aufsteigend" and "Absteigend". */
    readonly directions: { readonly asc: string; readonly desc: string };
    /** The button that closes the filter's sheet on a phone. */
    readonly done: string;
    readonly tagLabels: {
      readonly edit: (title: string) => string;
      readonly remove: (title: string) => string;
      /** A tag's value when every option is chosen on purpose, such as "Semester: Alle". */
      readonly all: string;
      /** A tag's value with several options chosen, such as "Semester: 3 ausgewählt". */
      readonly selected: (count: number) => string;
      /** The word before the values of an excluded filter, such as "Status: nicht Fux". */
      readonly not: string;
      /** The note above the options a prefix means, such as "beginnt mit „bur“". */
      readonly startsWith: (prefixes: readonly string[]) => string;
    };
  };
  readonly reset: string;
  /** The quick ranges, by ID, and fields of a date filter. */
  readonly dates: {
    readonly presets: Readonly<Record<string, string>>;
    readonly from: string;
    readonly to: string;
  };
  /** How a part of the query that does not apply explains itself. */
  readonly problems: {
    /** What is wrong with the part, such as "Hinter status: fehlt ein Wert." */
    readonly text: (problem: SearchProblem) => string;
    /** The title of the part's fixes in its tag, by what they are. */
    readonly offers: {
      readonly values: string;
      readonly keywords: string;
      readonly fix: string;
    };
    /** The name of a red tag's button that opens its fixes. */
    readonly fix: (part: string) => string;
    /** The name of a red tag's button that removes it. */
    readonly remove: (part: string) => string;
  };
};

/** What the wording of a problem reads: its code and the part as typed. */
type SearchProblem = {
  readonly code: string;
  readonly keyword: string;
  readonly value: string;
};

/** What is wrong with a part of the query, without its fixes. */
function problemText(problem: SearchProblem): string {
  const keyword = `${problem.keyword}:`;
  const value = `„${problem.value}“`;
  switch (problem.code) {
    case "emptyValue":
      return `Hinter ${keyword} steht nichts, also gilt jeder Wert. Schreibe einen dahinter, um zu filtern.`;
    case "unknownValue":
      return `${keyword} kennt ${value} nicht.`;
    case "unknownType":
      return `${value} ist keine Art.`;
    case "invalidYesNo":
      return `${keyword} erwartet ja, nein oder offen.`;
    case "unknownPeriod":
      return `${keyword} erwartet laufend oder vergangen.`;
    case "unknownGrouping":
      return `Nach ${value} lässt sich hier nicht gruppieren.`;
    case "invalidFormat":
      return `${value} ist kein Dateiformat.`;
    case "invalidDate":
      return `${value} ist kein Datum. Schreibe zum Beispiel 01.12.2025, 12.2025 oder 2025.`;
    case "unknownSortField":
      return `Nach ${value} lässt sich hier nicht sortieren.`;
    case "duplicateSort":
      return "Nur die erste Sortierung zählt.";
    case "sortNeedsSingleKind":
      return "sort: geht nur, wenn die Suche eine einzige Art sucht.";
    case "unknownKeyword":
      return `Unbekannter Filter ${keyword}`;
    case "notAllowedInView":
      return `${keyword} gibt es auf dieser Seite nicht.`;
    case "filterNotForType":
    case "filtersWithoutKind":
      return `${keyword} passt nicht zu den anderen Filtern.`;
    case "orInView":
      return "OR gibt es auf dieser Seite nicht.";
    case "orWithoutOperand":
      return "OR braucht davor und dahinter etwas, das es verbindet.";
    case "invalidOrOperand":
      return "OR verbindet Wörter und Filter, aber keine Art und keine Sortierung.";
    case "queryTooLong":
      return "Die Suche ist zu lang. Erlaubt sind 200 Zeichen.";
    case "tooManyWords":
      return "Die Suche hat zu viele Wörter. Erlaubt sind 10.";
    case "tooManyFilters":
      return "Die Suche hat zu viele Filter. Erlaubt sind 10.";
    case "tooManyAlternatives":
      return "Die Suche hat zu viele Alternativen. OR ergibt höchstens 32.";
    default:
      return "Dieser Teil der Suche wird nicht angewendet.";
  }
}

export const searchLabels = defineCatalog<SearchLabels>({
  "de-DE": {
    shortcut: { apple: "⌘F", other: "Strg+F" },
    suggestions: "Vorschläge",
    filterBy: (title) => `Filtern nach ${title}`,
    complete: "Suche ergänzen",
    choose: "Alle",
    filter: {
      label: "Filter",
      selectAll: "Alle auswählen",
      only: "nur",
      optionSearch: {
        label: (title) => `${title} suchen`,
        more: (count) => `Weitere anzeigen (${count})`,
      },
      directions: { asc: "Aufsteigend", desc: "Absteigend" },
      done: "Fertig",
      tagLabels: {
        edit: (title) => `${title} ändern`,
        remove: (title) => `Filter ${title} entfernen`,
        all: "Alle",
        selected: (count) => `${count} ausgewählt`,
        not: "nicht",
        startsWith: (prefixes) =>
          `beginnt mit ${prefixes.map((prefix) => `„${prefix}“`).join(" oder ")}`,
      },
    },
    reset: "Filter zurücksetzen",
    dates: {
      presets: {
        today: "Heute",
        "this-year": "Dieses Jahr",
        "last-year": "Letztes Jahr",
      },
      from: "Von",
      to: "Bis",
    },
    problems: {
      text: problemText,
      offers: {
        values: "Möglich",
        keywords: "Filter auf dieser Seite",
        fix: "Meintest du",
      },
      fix: (part) => `${part} korrigieren`,
      remove: (part) => `${part} entfernen, wird nicht angewendet`,
    },
  },
});
