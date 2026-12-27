import { useState } from "react";
import type { ViewName } from "../internal/catalogue";
import {
  GROUPS,
  keywordSpec,
  sortFieldsFor,
  VIEWS,
  valueSuggestionsOf,
} from "../internal/catalogue";
import { fold } from "../internal/fold";
import { NAME_LEVELS, resolve, WORD_LEVELS } from "../internal/resolve";
import { semesterSpellings } from "../internal/semester-spellings";
import type {
  DateBasis,
  DateKeyword,
  FilterKeyword,
  KeywordName,
  ParsedQuery,
  Problem,
  ProblemCode,
  Sort,
} from "../internal/model";
import { withKeyword, withSort } from "../internal/serializer";
import { hasKeyword } from "./search-query";
import { useSearchQuery } from "./search-query-context";
import { readValues, writeValue } from "../internal/tokenizer";
import {
  type QueryMarkData,
  type QueryRange,
  tagSplit,
  useViewQuery,
  withoutRanges,
} from "./view-query";

/**
 * A value a filter keyword takes on a page, such as the status "Fux":
 * its ID, what the query writes, other spellings that mean it, such as
 * "keiner" for "none", the label the menu and the tag show, how many
 * entries it shows, and more text a search for it may match, such as an
 * event's first day.
 */
export type QueryFilterValue = {
  readonly id: string;
  readonly value: string;
  readonly spellings?: readonly string[];
  readonly label: string;
  readonly count?: number;
  readonly matches?: string;
};

/**
 * A filter keyword a page offers in its menu, as a tag, and among the
 * suggestions (ADR 049). offers is "every" when the menu lists every
 * value and no filter means all of them, such as the statuses; "chosen"
 * when values are picked from the suggestions, the menu lists only
 * those, and no filter means none, such as events. glyph is handed on to
 * the suggestions. The view adds the titles of
 * sections and suggestions, which this module does not know.
 */
export type QueryFilter<Glyph> = {
  readonly keyword: FilterKeyword | "type";
  readonly values: readonly QueryFilterValue[];
  readonly offers: "every" | "chosen";
  readonly glyph?: Glyph;
};

/**
 * A section of the filter menu, in the shape of the design system's
 * without its title; id is the keyword. isSet says that the query holds
 * the keyword, also when it chooses the default, such as semester:
 * alone for every semester; onUnset removes it, back to the default.
 */
export type QuerySection = {
  readonly kind: "multi";
  readonly id: FilterKeyword | "type";
  readonly isSet: boolean;
  readonly selectedIds: readonly string[];
  readonly defaultIds: readonly string[];
  readonly options: readonly {
    readonly id: string;
    readonly label: string;
    readonly count?: number;
    readonly matches?: string;
  }[];
  readonly onChange: (ids: readonly string[]) => void;
  readonly onUnset: () => void;
  readonly isSearchable?: boolean;
  readonly text?: QuerySectionText;
  readonly excluded?: QueryExcluded;
};

/**
 * The values a filter excludes, such as Fux for -status:Fux, in the shape
 * of the design system's excluded part of a section.
 */
export type QueryExcluded = {
  readonly options: readonly { readonly id: string; readonly label: string }[];
  readonly selectedIds: readonly string[];
  readonly onChange: (ids: readonly string[]) => void;
  readonly onUnset: () => void;
};

/**
 * A filter's values as its tag edits them (PRD 011, "A tag is edited in
 * place"): value is the typed values joined by commas, such as
 * "Fux,*bursch"; shown, when a value is no exact name, the tag's value
 * with the names they mean, such as "Fux, *bursch (Fux, Bursch)".
 * onChange writes edited text back; empty text removes the filter.
 * prefixes are the values that mean names by their start, such as "bur".
 */
export type QuerySectionText = {
  readonly value: string;
  readonly shown?: string;
  readonly prefixes: readonly string[];
  readonly onChange: (text: string) => void;
};

/**
 * An entry of the search's suggestions, in the design system's shape
 * without its group and detail: a value of a keyword's filter by ID.
 */
export type QuerySuggestion<Glyph> = {
  readonly id: string;
  readonly keyword: FilterKeyword | "type";
  readonly valueId: string;
  readonly label: string;
  readonly glyph?: Glyph;
  readonly onSelect: () => void;
};

/**
 * A part of a view's query that does not apply (PRD 011, "A part that
 * does not apply"), as data without text, in the shape of the design
 * system's SearchFilterProblem. part is the text of the part, for its
 * red tag, or null for a problem of the whole query. keyword and value
 * are the part as typed, such as "status" and "Fuxx"; name is the keyword
 * it means, if any. fixes replace the part, and offers says what they
 * are: values of the keyword, keywords this view has, or one corrected
 * spelling. onRemove takes the part out of the query. kind says whether
 * the part does not apply or is an empty filter, such as semester:
 * alone, which applies nothing and offers its values.
 */
export type QueryProblem = {
  readonly id: string;
  readonly part: string | null;
  readonly code: ProblemCode | "unknownValue" | "emptyValue";
  readonly kind: "unapplied" | "empty";
  readonly keyword: string;
  readonly name?: KeywordName;
  readonly value: string;
  readonly offers: "values" | "keywords" | "fix" | "none";
  readonly fixes: readonly {
    readonly id: string;
    readonly label: string;
    readonly onSelect: () => void;
  }[];
  readonly onRemove: (() => void) | null;
};

/**
 * A completion of the word being typed, in the design system's shape
 * without its group: a keyword of the view, such as "format:" for "fo",
 * which it types so its values follow; or, after a keyword without a
 * filter of the page, such as "sort:", a value the keyword takes, which
 * it writes. label is query text, such as "sort:name".
 */
export type QueryCompletion = {
  readonly id: string;
  readonly label: string;
  readonly onSelect: () => void;
};

/** Whether a change of the query was typed or made by a control. */
export type QueryChange = "typing" | "control";

/**
 * What a filter keyword chooses in a query: nothing, some values by ID,
 * or values no option names, such as status:Fuxx, as typed. Excluded
 * filters, such as -status:Fux, choose nothing here; their section's
 * excluded part shows them.
 */
export type QueryChoice =
  | { readonly kind: "none" }
  | { readonly kind: "some"; readonly ids: readonly string[] }
  | { readonly kind: "custom"; readonly text: string };

/**
 * A field a page's sort menu offers: its ID and the sort: it writes when
 * chosen, in the field's natural direction.
 */
export type QuerySortOption = { readonly id: string; readonly sort: Sort };

/**
 * The sort menu's section, in the shape of the design system's sort
 * section without its title and labels: the field of the query's sort,
 * CUSTOM_CHOICE for a sort no field names, or the default without one,
 * and the direction. isSet says that the query holds sort:, also at the
 * default; onUnset removes it.
 */
export type QueryOrderSection = {
  readonly kind: "sort";
  readonly id: "sort";
  readonly selectedId: string;
  readonly defaultId: string;
  readonly isSet: boolean;
  readonly onUnset: () => void;
  readonly options: readonly {
    readonly id: string;
    readonly direction: Sort["direction"];
    readonly onSelect: () => void;
  }[];
  readonly direction: Sort["direction"];
  readonly onDirection: (direction: Sort["direction"]) => void;
};

/**
 * The grouping menu's section, in the shape of the design system's
 * single section without its title and labels. isSet says that the
 * query holds gruppe:, also at the default; onUnset removes it.
 * showsOnly: the filter button does not count it.
 */
export type QuerySortSection = {
  readonly kind: "single";
  readonly id: "group";
  readonly selectedId: string;
  readonly defaultId: string;
  readonly showsOnly: true;
  readonly isSet: boolean;
  readonly onUnset: () => void;
  readonly options: readonly {
    readonly id: string;
    readonly onSelect: () => void;
  }[];
};

/** The ID of the option that stands for a filter the menu cannot show. */
export const CUSTOM_CHOICE = "custom";

/**
 * The search and filter of a view with the query as the one truth
 * (ADR 049). text is the query in the address; onText writes it, after
 * every keystroke as "typing" and after a control as "control". Every
 * filter of the given keywords shows as a tag instead of text: search is
 * the field without them, its marks, hint, and suggestions; sections are
 * the menu's sections for them; choice reads what the settled query
 * chooses, for filtering a list. write sets the whole query, such as for
 * a control the page keeps itself; reset removes the filters. The file
 * explorer passes its open folder, as useViewQuery takes it. tagged
 * names, for the parsed query, keywords of sections the page builds
 * itself, such as typ:, that leave the text too while the page shows
 * them as a tag.
 */
export function useQuerySearch<Glyph>(options: {
  readonly view: ViewName;
  readonly text: string;
  readonly onText: (text: string, change: QueryChange) => void;
  readonly filters: readonly QueryFilter<Glyph>[];
  readonly folder?: string;
  readonly tagged?: (query: ParsedQuery) => readonly KeywordName[];
  readonly dates?: readonly DateBasis[];
}) {
  const { today } = useSearchQuery();
  const dates = options.dates ?? [];
  const { onText, filters } = options;
  const unknown = (parsed: ParsedQuery) => [
    ...unknownKeywords(parsed),
    ...unknownValues(parsed, filters),
  ];
  const query = useViewQuery(
    options.view,
    options.text,
    options.folder,
    unknown,
  );
  const [isTyping, setTyping] = useState(false);
  const typed = query.parsed;
  // A grouping the view offers is its menu's tag, not text.
  const tagged: readonly KeywordName[] = [
    ...(options.tagged?.(typed) ?? []),
    ...dates.flatMap(dateKeywords),
    ...(VIEWS[options.view].groups === undefined ? [] : ["group" as const]),
  ];
  const found: readonly ViewProblem[] = [
    ...typed.problems,
    ...unknown(typed),
    ...emptyFilters(typed, filters, tagged),
  ].sort((a, b) => a.start - b.start);
  // While typing, a part at the very end is still text: no tag yet.
  const shown = found.filter(
    (problem) => !(isTyping && problem.end === typed.text.length),
  );
  const problems = shown.filter(isPart);
  // While typing, a filter at the very end is still text, not a choice;
  // a part that does not apply chooses nothing either.
  const parsed = withoutRanges_(withoutTypedTail(typed, isTyping), problems);
  const split = tagSplit(
    typed,
    [...filters.map((filter) => filter.keyword), ...tagged],
    isTyping,
    problems,
  );
  const write = (text: string): void => {
    setTyping(false);
    query.settle(text);
    onText(text, "control");
  };
  const type = (shown: string): void => {
    const text = split.join(shown);
    setTyping(/\S$/u.test(shown));
    query.type(text);
    onText(text, "typing");
  };
  // Adds a value to a filter, with the field's text replaced by shown.
  const add = (
    filter: QueryFilter<Glyph>,
    value: QueryFilterValue,
    shown: string,
  ): void => {
    const current = choiceOf(parsed, filter);
    const ids = current.kind === "some" ? current.ids : [];
    write(
      withKeyword(
        split.join(shown),
        filter.keyword,
        valuesOf(filter, [...ids.filter((id) => id !== value.id), value.id]),
      ),
    );
  };
  return {
    parsed,
    settled: query.settled,
    text: parsed.text,
    search: {
      query: split.text,
      marks: split.marks as readonly QueryMarkData[],
      problems: problemsOf(typed, shown, options.view, filters, write),
      onQueryChange: type,
      onCommit: () => setTyping(false),
      suggestions: suggestionsOf(parsed, split.text, filters, add),
      completions: completionsOf(
        split.text,
        options.view,
        filters,
        type,
        (shown) => write(split.join(shown)),
      ),
    },
    sections: filters.map((filter) => sectionOf(parsed, filter, write)),
    sortSection: (sorts: readonly QuerySortOption[]) =>
      sortSectionOf(parsed, sorts, write),
    groupSection: groupSectionOf(parsed, options.view, write),
    dateSections: dates.map((basis) =>
      dateSectionOf(parsed, basis, today, write),
    ),
    choice: (keyword: FilterKeyword | "type"): QueryChoice => {
      const filter = filters.find((candidate) => candidate.keyword === keyword);
      return filter === undefined
        ? { kind: "none" }
        : choiceOf(query.settled, filter);
    },
    write,
    reset: () =>
      write(
        [
          ...filters.map((filter) => filter.keyword),
          ...dates.flatMap(dateKeywords),
        ].reduce(
          (text, keyword) => withKeyword(text, keyword, null),
          withKeyword(parsed.text, "group", null),
        ),
      ),
  };
}

/**
 * A problem of a view's query: one the parser finds, or a value the
 * page's filter does not know, unknownValue, which only views report.
 */
type ViewProblem = Omit<Problem, "code"> & {
  readonly code: ProblemCode | "unknownValue" | "emptyValue";
};

/** Whether a problem has a part a view leaves out, as a red tag. */
function isPart(problem: ViewProblem): boolean {
  return problem.code !== "tooManyAlternatives";
}

/**
 * The words of letters before a colon that name no keyword and are too
 * far from one for the parser to guess, such as "gi:" or "Notiz:Kasse".
 * The global search searches them as text; a view, whose keywords are
 * few, reads them as a keyword it does not know. 12:30 stays text.
 */
export function unknownKeywords(query: ParsedQuery): readonly ViewProblem[] {
  return query.tokens.flatMap((token): ViewProblem[] =>
    token.type === "word" &&
    /^-?[\p{L}-]+:/u.test(token.text) &&
    !query.problems.some(
      (problem) => problem.start === token.start && problem.end === token.end,
    )
      ? [{ start: token.start, end: token.end, code: "unknownKeyword" }]
      : [],
  );
}

/**
 * The filters without a value that no section of the page shows, such as
 * nach: or mitglied: alone: they filter nothing, so they show as a tag
 * that says "Alle" and offers the values the view knows, if any,
 * emptyValue. Those of a section, such as semester:, show as its tag.
 */
export function emptyFilters<Glyph>(
  query: ParsedQuery,
  filters: readonly QueryFilter<Glyph>[],
  tagged: readonly KeywordName[] = [],
): readonly ViewProblem[] {
  return query.tokens.flatMap((token): ViewProblem[] =>
    token.type === "keyword" &&
    token.value.trim() === "" &&
    !query.problems.some(
      (problem) => problem.start < token.end && problem.end > token.start,
    ) &&
    !tagged.includes(token.keyword) &&
    !filters.some((filter) => filter.keyword === token.keyword)
      ? [
          {
            start: token.start,
            end: token.end,
            code: "emptyValue",
            keyword: token.keyword,
          },
        ]
      : [],
  );
}

/**
 * The filters whose value the page's filter does not know, such as
 * status:Fuxx, while it knows its values; a filter the menu cannot show
 * but that names known values, such as -status:Fux, applies.
 */
export function unknownValues<Glyph>(
  query: ParsedQuery,
  filters: readonly QueryFilter<Glyph>[],
): readonly ViewProblem[] {
  return query.tokens.flatMap((token): ViewProblem[] => {
    if (token.type !== "keyword" || token.value === "") {
      return [];
    }
    const filter = filters.find(
      (candidate) =>
        candidate.keyword === token.keyword &&
        candidate.offers === "every" &&
        candidate.values.length > 0,
    );
    return filter === undefined ||
      token.values.every((value) => matching(filter, value).length > 0)
      ? []
      : [
          {
            start: token.start,
            end: token.end,
            code: "unknownValue",
            keyword: token.keyword,
          },
        ];
  });
}

/** The query without the tokens inside the ranges, for the controls. */
function withoutRanges_(
  query: ParsedQuery,
  ranges: readonly QueryRange[],
): ParsedQuery {
  return {
    ...query,
    tokens: query.tokens.filter((token) =>
      ranges.every(
        (range) => token.end <= range.start || token.start >= range.end,
      ),
    ),
  };
}

/**
 * The query without the keyword token at its very end while it is typed,
 * so the menu and the tags read only the filters already complete.
 */
export function withoutTypedTail(
  query: ParsedQuery,
  isTyping: boolean,
): ParsedQuery {
  return isTyping
    ? {
        ...query,
        tokens: query.tokens.filter(
          (token) =>
            token.type !== "keyword" || token.end !== query.text.length,
        ),
      }
    : query;
}

/**
 * What a filter keyword chooses in a query: its values by ID when every
 * filter of the keyword is included and names known values, which mean
 * OR; otherwise custom.
 */
export function choiceOf<Glyph>(
  query: ParsedQuery,
  filter: QueryFilter<Glyph>,
): QueryChoice {
  return choiceOfSign(query, filter, false);
}

/** What the filters of the keyword with one sign choose. */
function choiceOfSign<Glyph>(
  query: ParsedQuery,
  filter: QueryFilter<Glyph>,
  negated: boolean,
): QueryChoice {
  const values = query.tokens.flatMap((token) =>
    token.type === "keyword" &&
    token.keyword === filter.keyword &&
    token.negated === negated
      ? token.values
      : [],
  );
  if (values.length === 0) {
    return { kind: "none" };
  }
  const matched = values.map((value) => matching(filter, value));
  if (matched.some((names) => names.length === 0)) {
    // The values without their keyword, which the tag already names.
    return { kind: "custom", text: values.join(", ") };
  }
  const ids = matched.flat().map((value) => value.id);
  return { kind: "some", ids: ids.filter((id, at) => ids.indexOf(id) === at) };
}

/**
 * The values a typed value means (PRD 011, "Filter values match like
 * names"): by the name levels for a keyword whose values are names, such
 * as status:, else only as written, such as format:.
 */
export function matching<Glyph>(
  filter: QueryFilter<Glyph>,
  typed: string,
): readonly QueryFilterValue[] {
  return resolve(
    typed,
    filter.values,
    (value) => [value.value, ...(value.spellings ?? [])],
    keywordSpec(filter.keyword).value === "text" ? NAME_LEVELS : WORD_LEVELS,
  );
}

/** What the query writes for the values with the IDs, in their order. */
function valuesOf<Glyph>(
  filter: QueryFilter<Glyph>,
  ids: readonly string[],
): readonly string[] {
  const values = filter.values
    .filter((value) => ids.includes(value.id))
    .map((value) => value.value);
  return values.filter((value, at) => values.indexOf(value) === at);
}

/**
 * The menu's section of a filter. A filter the menu cannot show is one
 * option with its text; choosing values replaces it. Choosing every
 * value writes the keyword without a value, so the choice stays a tag.
 */
export function sectionOf<Glyph>(
  query: ParsedQuery,
  filter: QueryFilter<Glyph>,
  write: (text: string) => void,
): QuerySection {
  const choice = choiceOf(query, filter);
  const every = filter.values.map((value) => value.id);
  const defaultIds = filter.offers === "every" ? every : [];
  const chosen =
    choice.kind === "some"
      ? choice.ids
      : choice.kind === "none"
        ? defaultIds
        : [];
  const options = filter.values
    .filter((value) => filter.offers === "every" || chosen.includes(value.id))
    .map((value) => {
      const matches = matchesOf(filter, value);
      return {
        id: value.id,
        label: value.label,
        ...(value.count === undefined ? {} : { count: value.count }),
        ...(matches === "" ? {} : { matches }),
      };
    });
  const typed = choice.kind === "custom" ? [] : typedValues(query, filter);
  const labels = filter.values
    .filter((value) => chosen.includes(value.id))
    .map((value) => value.label);
  const isPrefix = (value: string): boolean =>
    !isExact(filter, value) &&
    !value.includes("*") &&
    matching(filter, value).length > 0;
  const text: QuerySectionText = {
    value: typed.join(","),
    prefixes: typed.filter(isPrefix),
    ...(typed.every((value) => isExact(filter, value))
      ? {}
      : {
          // A prefix ends in "…", so the tag says it means more names.
          shown: `${typed
            .map((value) => (isPrefix(value) ? `${value}…` : value))
            .join(", ")} (${labels.join(", ")})`,
        }),
    onChange: (edited) => {
      const values = readValues(edited);
      write(
        withKeyword(
          query.text,
          filter.keyword,
          values.length === 0 ? null : values,
          "included",
        ),
      );
    },
  };
  return {
    kind: "multi",
    id: filter.keyword,
    isSet: query.tokens.some(
      (token) =>
        token.type === "keyword" &&
        token.keyword === filter.keyword &&
        !token.negated,
    ),
    selectedIds: choice.kind === "custom" ? [CUSTOM_CHOICE] : chosen,
    defaultIds,
    options:
      choice.kind === "custom"
        ? [...options, { id: CUSTOM_CHOICE, label: choice.text }]
        : options,
    onChange: (ids) => {
      const picked = ids.filter((id) => id !== CUSTOM_CHOICE);
      const all =
        filter.offers === "every" && every.every((id) => picked.includes(id));
      if (filter.offers === "every" && picked.length === 0) {
        return;
      }
      // Every value chosen on purpose stays in the query, as keyword:.
      write(
        withKeyword(
          query.text,
          filter.keyword,
          all ? [] : picked.length === 0 ? null : ticked(filter, typed, picked),
          "included",
        ),
      );
    },
    onUnset: () =>
      write(withKeyword(query.text, filter.keyword, null, "included")),
    // Semesters only grow, so their list is searched from the start.
    ...(filter.keyword === "semester" ? { isSearchable: true } : {}),
    ...(choice.kind === "custom" ? {} : { text }),
    ...excludedOf(query, filter, write),
  };
}

/**
 * The section's excluded part while the query excludes values of the
 * keyword, such as -status:Fux, for its own tag "Status: nicht Fux": the
 * values excluded, which unticking keeps out no longer.
 */
function excludedOf<Glyph>(
  query: ParsedQuery,
  filter: QueryFilter<Glyph>,
  write: (text: string) => void,
): { readonly excluded?: QueryExcluded } {
  const choice = choiceOfSign(query, filter, true);
  if (choice.kind !== "some") {
    return {};
  }
  const values = filter.values.filter((value) => choice.ids.includes(value.id));
  return {
    excluded: {
      options: values.map((value) => ({
        id: value.id,
        label: value.label === "" ? value.value : value.label,
      })),
      selectedIds: choice.ids,
      onChange: (ids) =>
        write(
          withKeyword(
            query.text,
            filter.keyword,
            ids.length === 0 ? null : valuesOf(filter, ids),
            "excluded",
          ),
        ),
      onUnset: () =>
        write(withKeyword(query.text, filter.keyword, null, "excluded")),
    },
  };
}

/** The values typed for the filter's keyword, without negated ones. */
function typedValues<Glyph>(
  query: ParsedQuery,
  filter: QueryFilter<Glyph>,
): readonly string[] {
  return query.tokens.flatMap((token) =>
    token.type === "keyword" &&
    token.keyword === filter.keyword &&
    !token.negated
      ? token.values
      : [],
  );
}

/** Whether a typed value is one value's name as written. */
function isExact<Glyph>(filter: QueryFilter<Glyph>, typed: string): boolean {
  return filter.values.some((value) =>
    [value.value, ...(value.spellings ?? [])].some(
      (spelling) => fold(spelling) === fold(typed),
    ),
  );
}

/**
 * The typed values after the ticks changed to picked (PRD 011, "A tag is
 * edited in place"): a value stays while every name it means is still
 * ticked, else it becomes the names it still means; names newly ticked
 * follow.
 */
function ticked<Glyph>(
  filter: QueryFilter<Glyph>,
  typed: readonly string[],
  picked: readonly string[],
): readonly string[] {
  const meant = typed.map((value) => matching(filter, value));
  const kept = typed.flatMap((value, at) => {
    const names = meant[at] ?? [];
    return names.every((name) => picked.includes(name.id))
      ? [value]
      : names
          .filter((name) => picked.includes(name.id))
          .map((name) => name.value);
  });
  const covered = meant.flat().map((name) => name.id);
  const values = [
    ...kept,
    ...valuesOf(
      filter,
      picked.filter((id) => !covered.includes(id)),
    ),
  ];
  return values.filter((value, at) => values.indexOf(value) === at);
}

/** The query without the date filters of the bases, for a reset. */
export function withoutDates(
  text: string,
  bases: readonly DateBasis[],
): string {
  return bases
    .flatMap(dateKeywords)
    .reduce((rest, keyword) => withKeyword(rest, keyword, null), text);
}

/** The date keywords of one basis, such as nach: through in: for uploads. */
function dateKeywords(basis: DateBasis): readonly DateKeyword[] {
  const prefix = { date: "", changed: "changed-", end: "ends-" }[basis];
  return DATE_RELATIONS.map(
    (relation) => `${prefix}${relation}` as DateKeyword,
  );
}

const DATE_RELATIONS = ["after", "before", "since", "until", "in"] as const;

/** A quick range of a date section. */
export type QueryDatePreset = "today" | "this-year" | "last-year";

/**
 * A date section of the filter menu, in the shape of the design system's
 * dates section without its title and labels (PRD 011, "One wording for
 * every tag"): value is the date filters of one basis as typed, such as
 * "nach 2025"; from and to the days they leave, as YYYY-MM-DD. A preset
 * writes in: for today or a year; onRange writes ab: and bis: for the
 * days picked, or removes the filters for neither.
 */
export type QueryDateSection = {
  readonly kind: "dates";
  readonly id: DateBasis;
  readonly value: string;
  readonly from?: string;
  readonly to?: string;
  readonly presets: readonly {
    readonly id: QueryDatePreset;
    readonly isSelected: boolean;
    readonly onSelect: () => void;
  }[];
  readonly onRange: (from: string, to: string) => void;
  readonly isSet: boolean;
  readonly onUnset: () => void;
};

export function dateSectionOf(
  query: ParsedQuery,
  basis: DateBasis,
  today: string,
  write: (text: string) => void,
): QueryDateSection {
  const keywords = dateKeywords(basis);
  const tokens = query.tokens.flatMap((token) =>
    token.type === "keyword" &&
    keywords.includes(token.keyword as DateKeyword) &&
    !token.negated &&
    token.range !== undefined
      ? [{ ...token, range: token.range }]
      : [],
  );
  const without = (text: string): string =>
    keywords.reduce((rest, keyword) => withKeyword(rest, keyword, null), text);
  const [inKeyword, since, until] = [keywords[4], keywords[2], keywords[3]];
  const year = Number.parseInt(today.slice(0, 4), 10);
  const presetValues: Record<QueryDatePreset, string> = {
    today: "heute",
    "this-year": String(year),
    "last-year": String(year - 1),
  };
  const froms = tokens.flatMap((token) => token.range.from ?? []).sort();
  const tos = tokens.flatMap((token) => token.range.to ?? []).sort();
  const german = (day: string): string => day.split("-").reverse().join(".");
  const from = froms.at(-1);
  const to = tos.at(0);
  return {
    kind: "dates",
    id: basis,
    value: tokens
      .map((token) => `${token.spelling.toLowerCase()} ${token.value}`)
      .join(", "),
    ...(from === undefined ? {} : { from }),
    ...(to === undefined ? {} : { to }),
    presets: (Object.keys(presetValues) as QueryDatePreset[]).map((id) => ({
      id,
      isSelected:
        tokens.length === 1 &&
        tokens[0]?.keyword === inKeyword &&
        fold(tokens[0]?.value ?? "") ===
          (id === "today" ? "heute" : presetValues[id]),
      onSelect: () =>
        write(
          inKeyword === undefined
            ? query.text
            : withKeyword(without(query.text), inKeyword, [presetValues[id]]),
        ),
    })),
    onRange: (first, last) => {
      let text = without(query.text);
      if (first !== "" && since !== undefined) {
        text = withKeyword(text, since, [german(first)]);
      }
      if (last !== "" && until !== undefined) {
        text = withKeyword(text, until, [german(last)]);
      }
      write(text);
    },
    isSet: tokens.length > 0,
    onUnset: () => write(without(query.text)),
  };
}

/**
 * The sort menu's section of the fields a page offers, the first its
 * default. A field writes its sort: in its natural direction, the
 * direction keeps the field; both write also at the default, since the
 * user chose it.
 */
export function sortSectionOf(
  query: ParsedQuery,
  sorts: readonly QuerySortOption[],
  write: (text: string) => void,
): QueryOrderSection {
  const first = sorts[0];
  const sort = query.sort ?? first?.sort;
  const chosen = sorts.find((option) => option.sort.field === sort?.field);
  const selectedId =
    query.sort === undefined
      ? (first?.id ?? "")
      : (chosen?.id ?? CUSTOM_CHOICE);
  const direction = sort?.direction ?? "asc";
  return {
    kind: "sort",
    id: "sort",
    selectedId,
    defaultId: first?.id ?? "",
    isSet: hasKeyword(query, "sort"),
    onUnset: () => write(withSort(query.text, null)),
    direction,
    onDirection: (next) => {
      if (sort !== undefined) {
        write(withSort(query.text, { field: sort.field, direction: next }));
      }
    },
    options: [
      ...sorts.map((option) => ({
        id: option.id,
        direction: option.sort.direction,
        onSelect: () => write(withSort(query.text, option.sort)),
      })),
      ...(selectedId === CUSTOM_CHOICE
        ? [{ id: CUSTOM_CHOICE, direction, onSelect: () => {} }]
        : []),
    ],
  };
}

/**
 * The grouping menu's section of the groupings the view offers, the
 * first its default; empty for a view without them. Every pick writes
 * its gruppe:, also the default.
 */
export function groupSectionOf(
  query: ParsedQuery,
  view: ViewName,
  write: (text: string) => void,
): QuerySortSection {
  const groups = VIEWS[view].groups ?? [];
  const defaultId = groups[0] ?? "";
  const token = query.tokens.find(
    (candidate) =>
      candidate.type === "keyword" && candidate.keyword === "group",
  );
  const typed = token?.type === "keyword" ? fold(token.value) : "";
  const chosen = GROUPS.find(
    (group) =>
      groups.includes(group.value) &&
      [group.value, group.en, group.de].some(
        (spelling) => fold(spelling) === typed,
      ),
  );
  return {
    kind: "single",
    id: "group",
    showsOnly: true,
    selectedId: chosen?.value ?? defaultId,
    defaultId,
    isSet: token !== undefined,
    onUnset: () => write(withKeyword(query.text, "group", null)),
    options: groups.map((group) => ({
      id: group,
      onSelect: () => write(withKeyword(query.text, "group", [group])),
    })),
  };
}

/**
 * What the search suggests for the field's text: on an empty field the
 * values of each filter, so the filters show without their keywords; after a keyword, such as "status:F", its values that contain
 * what follows; otherwise the values that contain every word, which
 * replace the text. A semester also matches its other spellings, so
 * "Winter 18" suggests WS 2017/18 and WS 2018/19. Values already chosen
 * are left out.
 */
export function suggestionsOf<Glyph>(
  query: ParsedQuery,
  shown: string,
  filters: readonly QueryFilter<Glyph>[],
  add: (
    filter: QueryFilter<Glyph>,
    value: QueryFilterValue,
    shown: string,
  ) => void,
): readonly QuerySuggestion<Glyph>[] {
  if (shown.trim() === "") {
    return filters.flatMap((filter) =>
      valueSuggestions(query, filter, [], (value) => add(filter, value, "")),
    );
  }
  const last = /(?:^|\s)([\p{L}-]+):(\S*)$/u.exec(shown);
  const after = filters.find((filter) => {
    const spec = keywordSpec(filter.keyword);
    return (
      last?.[1] !== undefined &&
      [spec.en, spec.de].some(
        (spelling) => fold(spelling) === fold(last[1] ?? ""),
      )
    );
  });
  if (last !== null && after !== undefined) {
    const rest = shown.slice(0, last.index).trimEnd();
    return valueSuggestions(query, after, [fold(last[2] ?? "")], (value) =>
      add(after, value, rest),
    );
  }
  const words = fold(shown)
    .split(/\s+/u)
    .filter((word) => word !== "");
  return filters.flatMap((filter) =>
    valueSuggestions(query, filter, words, (value) => add(filter, value, "")),
  );
}

function valueSuggestions<Glyph>(
  query: ParsedQuery,
  filter: QueryFilter<Glyph>,
  words: readonly string[],
  onSelect: (value: QueryFilterValue) => void,
): readonly QuerySuggestion<Glyph>[] {
  const choice = choiceOf(query, filter);
  const chosen = choice.kind === "some" ? choice.ids : [];
  return filter.values
    .filter(
      (value) =>
        !chosen.includes(value.id) &&
        words.every((word) =>
          fold(`${value.label} ${matchesOf(filter, value)}`).includes(word),
        ),
    )
    .map((value) => ({
      id: `${filter.keyword}-${value.id}`,
      keyword: filter.keyword,
      valueId: value.id,
      label: value.label,
      ...(filter.glyph === undefined ? {} : { glyph: filter.glyph }),
      onSelect: () => onSelect(value),
    }));
}

/**
 * The problems of a view's query with their fixes: a corrected spelling
 * where the parser has one; the values of the keyword for a missing or
 * wrong value, from the view's filter or the catalogue; every keyword of
 * the view for a keyword it does not have or know.
 */
export function problemsOf<Glyph>(
  query: ParsedQuery,
  problems: readonly ViewProblem[],
  view: ViewName,
  filters: readonly QueryFilter<Glyph>[],
  write: (text: string) => void,
): readonly QueryProblem[] {
  const text = query.text;
  return problems.map((problem) => {
    const hasPart = isPart(problem);
    const raw = text.slice(problem.start, problem.end);
    const colon = raw.indexOf(":");
    const typedKeyword =
      colon < 0 ? "" : raw.slice(0, colon).replace(/^-/u, "");
    const prefix = raw.startsWith("-") ? "-" : "";
    const replace = (replacement: string) => () =>
      write(
        `${text.slice(0, problem.start)}${replacement}${text.slice(problem.end)}`,
      );
    const fixes = fixesOf(problem, view, filters);
    return {
      id: `${problem.start}-${problem.code}`,
      part: hasPart ? raw : null,
      kind: problem.code === "emptyValue" ? "empty" : "unapplied",
      code: problem.code,
      keyword: typedKeyword,
      ...(problem.keyword === undefined ? {} : { name: problem.keyword }),
      value: colon < 0 ? raw : raw.slice(colon + 1).replaceAll('"', ""),
      offers: fixes.offers,
      fixes: fixes.list.map((fix) => ({
        id: fix.label,
        label: fix.label,
        onSelect: replace(
          fixes.offers === "fix" ? fix.text : `${prefix}${fix.text}`,
        ),
      })),
      onRemove: hasPart ? () => write(withoutRanges(text, [problem])) : null,
    };
  });
}

type Fixes = {
  readonly offers: QueryProblem["offers"];
  readonly list: readonly { readonly label: string; readonly text: string }[];
};

function fixes(offers: Fixes["offers"], list: Fixes["list"]): Fixes {
  return { offers, list };
}

/** Value problems: the value is missing or not one the keyword takes. */
const VALUE_PROBLEMS: readonly ViewProblem["code"][] = [
  "unknownGrouping",
  "emptyValue",
  "unknownValue",
  "unknownType",
  "invalidYesNo",
  "invalidFormat",
  "invalidDate",
  "unknownSortField",
];

function fixesOf<Glyph>(
  problem: ViewProblem,
  view: ViewName,
  filters: readonly QueryFilter<Glyph>[],
): Fixes {
  const fix = problem.fix;
  if (fix !== undefined) {
    return fixes("fix", [{ label: fix.replacement, text: fix.replacement }]);
  }
  const keyword = problem.keyword;
  if (
    problem.code === "unknownKeyword" ||
    problem.code === "notAllowedInView" ||
    problem.code === "filterNotForType" ||
    problem.code === "filtersWithoutKind"
  ) {
    return fixes(
      "keywords",
      VIEWS[view].allowed
        .filter((name) => name !== keyword)
        .map((name) => {
          const spelling = `${keywordSpec(name).de}:`;
          return { label: spelling, text: spelling };
        }),
    );
  }
  if (keyword === undefined || !VALUE_PROBLEMS.includes(problem.code)) {
    return fixes("none", []);
  }
  const values = keywordValues(keyword, view, filters);
  return fixes(values.length === 0 ? "none" : "values", values);
}

/**
 * The values a keyword takes in a view, each with its query text, such
 * as "status:Fux": the values of the page's filter for the keyword, else
 * those of the catalogue for the view's kinds, such as the sort fields.
 */
function keywordValues<Glyph>(
  keyword: KeywordName,
  view: ViewName,
  filters: readonly QueryFilter<Glyph>[],
): readonly { readonly label: string; readonly text: string }[] {
  const spelling = keywordSpec(keyword).de;
  const filter = filters.find((candidate) => candidate.keyword === keyword);
  const kinds = VIEWS[view].types;
  const values =
    filter !== undefined
      ? filter.values
          .filter((value) => value.label !== "")
          .map((value) => ({ label: value.label, value: value.value }))
      : keyword === "group"
        ? GROUPS.filter((group) =>
            (VIEWS[view].groups ?? []).includes(group.value),
          ).map((group) => ({ label: group.de, value: group.de }))
        : keyword === "sort"
          ? kinds
              .flatMap((kind) => sortFieldsFor(kind, VIEWS[view].sorts))
              .map((field) => ({ label: field.de, value: field.de }))
              .filter(
                (value, at, all) =>
                  all.findIndex((other) => other.value === value.value) === at,
              )
          : (valueSuggestionsOf(keywordSpec(keyword)) ?? [])
              .filter(
                (value) =>
                  value.kinds === undefined ||
                  value.kinds.some((kind) => kinds.includes(kind)),
              )
              .map((value) => ({ label: value.de, value: value.de }));
  return values.map((value) => ({
    label: value.label,
    text: `${spelling}:${writeValue(value.value)}`,
  }));
}

/** The fewest letters of a word that suggest the keywords it starts. */
const COMPLETES_FROM = 2;

/**
 * What completes the last word of the field's text, shown: the view's
 * keywords it starts, from COMPLETES_FROM letters; or, after a keyword
 * of the view that has no filter on the page, its values that start with
 * what follows, until one is typed in full. type types a new text of the field; write writes one.
 */
export function completionsOf<Glyph>(
  shown: string,
  view: ViewName,
  filters: readonly QueryFilter<Glyph>[],
  type: (shown: string) => void,
  write: (shown: string) => void,
): readonly QueryCompletion[] {
  const allowed = VIEWS[view].allowed;
  const after = /(^|\s)(-?)([\p{L}-]+):(\S*)$/u.exec(shown);
  if (after !== null) {
    const keyword = allowed.find((name) =>
      spellingsOf(name).includes(fold(after[3] ?? "")),
    );
    if (
      keyword === undefined ||
      filters.some((filter) => filter.keyword === keyword)
    ) {
      return [];
    }
    const rest = shown.slice(0, after.index + (after[1] ?? "").length);
    const typed = fold(after[4] ?? "");
    return keywordValues(keyword, view, filters)
      .filter(
        (value) =>
          fold(value.label).startsWith(typed) && fold(value.label) !== typed,
      )
      .map((value) => ({
        id: `value-${value.text}`,
        label: value.text,
        onSelect: () => write(`${rest}${after[2] ?? ""}${value.text}`),
      }));
  }
  const word = /(^|\s)(-?)([\p{L}-]+)$/u.exec(shown);
  const typed = fold(word?.[3] ?? "");
  if (word === null || typed.length < COMPLETES_FROM) {
    return [];
  }
  const rest = shown.slice(0, word.index + (word[1] ?? "").length);
  return allowed
    .filter((name) =>
      spellingsOf(name).some(
        (spelling) => spelling.startsWith(typed) && spelling !== typed,
      ),
    )
    .map((name) => {
      const spelling = `${keywordSpec(name).de}:`;
      return {
        id: `keyword-${name}`,
        label: spelling,
        onSelect: () => type(`${rest}${word[2] ?? ""}${spelling}`),
      };
    });
}

/** The folded spellings of a keyword in both languages. */
function spellingsOf(name: KeywordName): readonly string[] {
  const spec = keywordSpec(name);
  return [fold(spec.de), fold(spec.en)];
}

/**
 * More text a value is found by besides its label: its own matches and,
 * for a semester, its other spellings, so "Winter 18" finds WS 2017/18
 * and WS 2018/19 in the suggestions and in the menu's search alike.
 */
function matchesOf<Glyph>(
  filter: QueryFilter<Glyph>,
  value: QueryFilter<Glyph>["values"][number],
): string {
  const spellings =
    filter.keyword === "semester" ? semesterSpellings(value.label) : "";
  return `${value.matches ?? ""} ${spellings}`.trim();
}
