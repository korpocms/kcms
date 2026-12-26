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
  readonly filter: {
    readonly label: string;
    readonly selectAll: string;
    readonly only: string;
    readonly tagLabels: {
      readonly edit: (title: string) => string;
      readonly remove: (title: string) => string;
    };
  };
  readonly reset: string;
  /** How a part of the query that does not apply explains itself. */
  readonly problems: {
    /** What is wrong with the part, such as "Hinter status: fehlt ein Wert." */
    readonly text: (problem: SearchProblem) => string;
    /** What the fixes are, such as "Möglich:", by SearchProblem's offers. */
    readonly offers: {
      readonly values: string;
      readonly keywords: string;
      readonly fix: string;
    };
    /** The name of a red chip's button, such as "status: entfernen, …". */
    readonly remove: (part: string) => string;
    /** The link to the global search, which applies the part. */
    readonly global: string;
  };
};

/**
 * A part of a view's query that does not apply, in the shape the core
 * search-query module gives it; see its QueryProblem.
 */
export type SearchProblem = {
  readonly id: string;
  readonly part: string | null;
  readonly code: string;
  readonly keyword: string;
  readonly value: string;
  readonly offers: "values" | "keywords" | "fix" | "none";
  readonly fixes: readonly {
    readonly id: string;
    readonly label: string;
    readonly onSelect: () => void;
  }[];
  readonly isGlobal: boolean;
  readonly onRemove: (() => void) | null;
};

/**
 * The problems of a view's query worded for the design system's search
 * field: each with its text, its fixes, and the link to the global
 * search where that applies the part; globalHref is that search with the
 * whole query, left out where the page has no link to it.
 */
export function problemNotes(
  problems: readonly SearchProblem[],
  labels: SearchLabels,
  globalHref?: string,
) {
  return problems.map((problem) => {
    const lead =
      problem.offers === "none"
        ? ""
        : ` ${labels.problems.offers[problem.offers]}`;
    const onRemove = problem.onRemove;
    return {
      id: problem.id,
      ...(problem.part === null || onRemove === null
        ? {}
        : {
            part: problem.part,
            removeLabel: labels.problems.remove(problem.part),
            onRemove,
          }),
      text: `${labels.problems.text(problem)}${lead}`,
      options: problem.fixes,
      ...(problem.isGlobal && globalHref !== undefined
        ? { link: { text: labels.problems.global, href: globalHref } }
        : {}),
    };
  });
}

/**
 * A completion of the typed word, in the shape the core search-query
 * module gives it; see its QueryCompletion.
 */
export type SearchCompletion = {
  readonly id: string;
  readonly label: string;
  readonly onSelect: () => void;
};

/** The completions as suggestions of the design system's search field. */
export function completionItems(
  completions: readonly SearchCompletion[],
  labels: SearchLabels,
) {
  return completions.map((completion) => ({
    ...completion,
    group: labels.complete,
  }));
}

/** What is wrong with a part of the query, without its fixes. */
function problemText(problem: SearchProblem): string {
  const keyword = `${problem.keyword}:`;
  const value = `„${problem.value}“`;
  switch (problem.code) {
    case "missingValue":
      return `Hinter ${keyword} fehlt ein Wert.`;
    case "unknownType":
      return `${value} ist keine Art.`;
    case "invalidYesNo":
      return `${keyword} erwartet ja oder nein.`;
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
    filter: {
      label: "Filter",
      selectAll: "Alle auswählen",
      only: "nur",
      tagLabels: {
        edit: (title) => `${title} ändern`,
        remove: (title) => `Filter ${title} entfernen`,
      },
    },
    reset: "Filter zurücksetzen",
    problems: {
      text: problemText,
      offers: {
        values: "Möglich:",
        keywords: "Filter auf dieser Seite:",
        fix: "Meintest du:",
      },
      remove: (part) => `${part} entfernen, wird nicht angewendet`,
      global: "In der globalen Suche suchen",
    },
  },
});
