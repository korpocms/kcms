/**
 * The types of the search query language (PRD 011, ADR 042). The public
 * API of core/search-query hands them on unchanged.
 */

/**
 * A kind of search result. An album is searched only in its own view, in
 * the browser; the global search does not offer it.
 */
export type Kind =
  | "member"
  | "semester"
  | "charge"
  | "office"
  | "file"
  | "album";

/** A kind the global search offers. */
export type GlobalKind = Exclude<Kind, "album">;

/** Whether the global search offers the kind. */
export function isGlobalKind(kind: Kind): kind is GlobalKind {
  return kind !== "album";
}

/** Every kind the global search offers, in the order it lists them. */
export const ALL_KINDS: readonly Kind[] = [
  "member",
  "semester",
  "charge",
  "office",
  "file",
];

/** The two languages every keyword is spelled in. */
export type Language = "en" | "de";

/** A date keyword without its prefix: how it reads a date. */
export type DateRelation = "after" | "before" | "since" | "until" | "in";

/**
 * Which date of a result a date keyword compares: "date" is the date
 * that matters for the kind (semester start, upload), "changed" the last
 * change of a file, "end" the end of a semester.
 */
export type DateBasis = "date" | "changed" | "end";

/** The canonical English name of a keyword, without its colon. */
export type KeywordName =
  | "type"
  | "status"
  | "member"
  | "semester"
  | "position"
  | "charge"
  | "office"
  | "discharged"
  | "photos"
  | "folder"
  | "by"
  | "changed-by"
  | "format"
  | "period"
  | "group"
  | DateRelation
  | `changed-${DateRelation}`
  | `ends-${DateRelation}`
  | "sort";

/** A keyword that narrows results down; type and sort are none. */
export type FilterKeyword = Exclude<
  KeywordName,
  "type" | "sort" | "group" | DateKeyword
>;

/** A keyword that filters by a date. */
export type DateKeyword =
  | DateRelation
  | `changed-${DateRelation}`
  | `ends-${DateRelation}`;

/** What a keyword takes as its value. */
export type ValueType =
  | "type"
  | "text"
  | "yesNo"
  | "date"
  | "format"
  | "sort"
  | "period"
  | "group";

/** A field results of one kind can be sorted by, in canonical English. */
export type SortField =
  | "name"
  | "status"
  | "start"
  | "semester"
  | "position"
  | "member"
  | "changed"
  | "changed-by"
  | "by"
  | "size"
  | "uploaded"
  | "first-name"
  | "joined";

export type SortDirection = "asc" | "desc";

export type Sort = {
  readonly field: SortField;
  readonly direction: SortDirection;
};

/**
 * Where a query is typed: the global search, or the search field of a
 * view, which fixes the kinds, allows only some keywords and no OR, and
 * in the file explorer presets the open folder (PRD 011, "Each view
 * searches only its own kind").
 */
export type Scope =
  | { readonly kind: "global" }
  | {
      readonly kind: "view";
      readonly types: readonly Kind[];
      readonly allowed: readonly KeywordName[];
      /** The open folder, a folder filter value every query keeps. */
      readonly folder?: string;
      /** The fields the view sorts by, where they differ from its kinds'. */
      readonly sorts?: readonly SortField[];
      /** The groupings gruppe: takes in the view, by value; none without. */
      readonly groups?: readonly string[];
    };

/**
 * What reading a query needs: where it is typed, the instance's time
 * zone, and today in that zone as YYYY-MM-DD, which heute and today
 * mean.
 */
export type ParseContext = {
  readonly scope: Scope;
  readonly timeZone: string;
  readonly today: string;
};

/** An inclusive range of days as YYYY-MM-DD; a missing end is open. */
export type DateRange = { readonly from?: string; readonly to?: string };

/**
 * A part of the query string, from start up to end (exclusive), in
 * UTF-16 code units as String.prototype.slice counts them. negated is a
 * leading "-".
 */
export type Token = {
  readonly start: number;
  readonly end: number;
  readonly negated: boolean;
} & (
  | { readonly type: "word" | "phrase"; readonly text: string }
  | {
      readonly type: "keyword";
      readonly keyword: KeywordName;
      /** The keyword as typed, such as "Geändert-von". */
      readonly spelling: string;
      /** The value without quotes. */
      readonly value: string;
      /** The values a comma separates in value, each trimmed. */
      readonly values: readonly string[];
      /** For a date keyword with a valid date, the days it means. */
      readonly range?: DateRange;
    }
  | { readonly type: "or" }
);

/** What is wrong with a part of a query. */
export type ProblemCode =
  /** A word before a colon is close to a keyword, such as mitlgied:. */
  | "unknownKeyword"
  /** typ: with a value that is no type, such as typ:foo. */
  | "unknownType"
  /** discharged: or photos: with a value other than yes or no. */
  | "invalidYesNo"
  /** zeitraum: with a value other than laufend or vergangen. */
  | "unknownPeriod"
  /** gruppe: with a grouping the view does not offer. */
  | "unknownGrouping"
  /** A date in no accepted format, such as nach:01-12-2025. */
  | "invalidDate"
  /** format: with a value that is no extension or group. */
  | "invalidFormat"
  /** sort: with a field the kind cannot be sorted by. */
  | "unknownSortField"
  /** sort: while the query searches several kinds. */
  | "sortNeedsSingleKind"
  /** A second sort:; only the first counts. */
  | "duplicateSort"
  /** A filter that none of the chosen types understands; kinds names them. */
  | "filterNotForType"
  /** Filters that no kind understands together. */
  | "filtersWithoutKind"
  /** OR next to a type or sort:, which are no alternatives. */
  | "invalidOrOperand"
  /** OR at the start or end, or twice in a row. */
  | "orWithoutOperand"
  /** A keyword the view does not allow; the global search may. */
  | "notAllowedInView"
  /** OR, which views do not allow. */
  | "orInView"
  /** The query is longer than 200 characters. */
  | "queryTooLong"
  /** More than 10 words and phrases. */
  | "tooManyWords"
  /** More than 10 filters. */
  | "tooManyFilters"
  /** OR and excluded dates expand to more than 32 alternatives. */
  | "tooManyAlternatives";

/**
 * A problem with the part of the query from start to end. fix, when
 * given, replaces that part. keyword is the keyword the problem is
 * about; kinds the kinds it concerns, such as the chosen types for
 * filterNotForType or the view's kinds for notAllowedInView.
 */
export type Problem = {
  readonly start: number;
  readonly end: number;
  readonly code: ProblemCode;
  readonly fix?: { readonly replacement: string };
  readonly keyword?: KeywordName;
  readonly kinds?: readonly Kind[];
};

/** A filter of one OR group, its values meaning OR. */
export type GroupFilter = {
  readonly keyword: FilterKeyword;
  readonly values: readonly string[];
  readonly negated: boolean;
};

/** A date filter of one OR group, as inclusive days. */
export type GroupDate = DateRange & { readonly basis: DateBasis };

/**
 * One alternative of the query: everything in it must match. Several
 * groups mean OR. kinds are the kinds that understand every filter of
 * the group, within the chosen or fixed types.
 */
export type QueryGroup = {
  readonly kinds: readonly Kind[];
  readonly words: readonly string[];
  readonly phrases: readonly string[];
  readonly excluded: readonly string[];
  readonly filters: readonly GroupFilter[];
  readonly dates: readonly GroupDate[];
};

/**
 * A query as read. kinds are the kinds to search, the union of the
 * groups' kinds. A query with problems is invalid: its groups hold only
 * the valid parts, and the PRD expects callers to show the problems
 * rather than results.
 */
export type ParsedQuery = {
  readonly text: string;
  readonly tokens: readonly Token[];
  readonly kinds: readonly Kind[];
  readonly groups: readonly QueryGroup[];
  readonly sort?: Sort;
  readonly problems: readonly Problem[];
};

/** The canonical English name of a filter in the API's criteria. */
export type CriteriaFilterName =
  | "status"
  | "member"
  | "semester"
  | "position"
  | "discharged"
  | "folder"
  | "by"
  | "changed-by"
  | "format";

/** The date of a result a criteria date compares. */
export type CriteriaDateField = "start" | "end" | "uploaded" | "changed";

/**
 * What the API searches one kind for (ADR 042): every word, phrase,
 * filter, and date must match, no excluded word or phrase may. Several
 * values of one filter mean OR, two filters of the same name AND.
 */
export type Criteria = {
  words: string[];
  phrases: string[];
  excluded: string[];
  filters: { name: CriteriaFilterName; values: string[]; negated: boolean }[];
  dates: { field: CriteriaDateField; from?: string; to?: string }[];
  sort?: { field: SortField; direction: SortDirection };
};

/** A value a keyword takes from a fixed list, in both languages. */
export type ValueSuggestion = {
  /** The canonical value, such as "image" or "none". */
  readonly value: string;
  readonly en: string;
  readonly de: string;
  /** For a format group, its extensions. */
  readonly extensions?: readonly string[];
  /** For a sort field, the kinds that can be sorted by it. */
  readonly kinds?: readonly Kind[];
};

/**
 * A keyword for help and autocomplete. Its spellings are data, not UI
 * text; views translate what they show around them.
 */
export type KeywordSuggestion = {
  readonly keyword: KeywordName;
  readonly en: string;
  readonly de: string;
  readonly value: ValueType;
  /** The kinds that understand it; every kind for type and sort. */
  readonly kinds: readonly Kind[];
  /** The values it takes from a fixed list, if any. */
  readonly values?: readonly ValueSuggestion[];
};
