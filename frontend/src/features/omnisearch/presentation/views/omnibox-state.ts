import type { HighlightRange } from "../../../../design-system/atoms/highlighted-text/atom-highlighted-text.tsx";
import type { QueryMark } from "../../../../design-system/atoms/query-input/atom-query-input.tsx";
import type { OmniboxTag } from "../../../../design-system/organisms/omnibox/org-omnibox.tsx";

/** A kind of result of the global search. */
export type ResultKind = "member" | "semester" | "charge" | "office" | "file";

/**
 * What is wrong with a part of a query, one code per kind of problem of
 * the query language (PRD 011, "Invalid queries say how to fix them").
 */
export type QueryProblemCode =
  | "unknownKeyword"
  | "unknownType"
  | "invalidYesNo"
  | "unknownPeriod"
  | "unknownGrouping"
  | "invalidDate"
  | "invalidFormat"
  | "unknownSortField"
  | "sortNeedsSingleKind"
  | "duplicateSort"
  | "filterNotForType"
  | "filtersWithoutKind"
  | "invalidOrOperand"
  | "orWithoutOperand"
  | "notAllowedInView"
  | "orInView"
  | "queryTooLong"
  | "tooManyWords"
  | "tooManyFilters"
  | "tooManyAlternatives";

/**
 * A part of a query that cannot be understood: the part as typed, its
 * keyword with the colon, the value after it, the kinds the problem
 * concerns, and with a fix the replacement of the part and the whole
 * query fixed.
 */
export type QueryProblem = {
  readonly code: QueryProblemCode;
  readonly part: string;
  readonly keyword: string;
  readonly value: string;
  readonly kinds: readonly ResultKind[];
  readonly replacement?: string;
  readonly fixed?: string;
};

/**
 * A line under a result's title, as data the view formats: a text, a day
 * YYYY-MM-DD, a period "YYYY-MM-DD/YYYY-MM-DD" whose end is empty while
 * open, or a flag such as left. A text carries the parts that matched,
 * such as of a Biername; the other types carry none.
 */
export type ResultDetail = {
  readonly type: "text" | "date" | "period" | "flag";
  readonly value: string;
  readonly highlights: readonly HighlightRange[];
};

/**
 * A result with the page it opens. isGuess says it was found only
 * because its name is written or sounds similar to the words.
 */
export type ResultItem = {
  readonly id: string;
  readonly title: string;
  readonly details: readonly ResultDetail[];
  readonly highlights: readonly HighlightRange[];
  readonly isGuess: boolean;
  readonly href: string;
};

/**
 * A group of results: those of one kind, with the number of all, the
 * view that lists them all (null where the user cannot use it), and
 * whether the kind could not be searched; or the results related to the
 * best result, named by its title.
 */
export type ResultGroup =
  | {
      readonly kind: "kind";
      readonly of: ResultKind;
      readonly total: number;
      readonly items: readonly ResultItem[];
      readonly allHref: string | null;
      readonly isUnavailable: boolean;
    }
  | {
      readonly kind: "related";
      readonly to: string;
      readonly items: readonly ResultItem[];
    };

/** A chip of the help that adds a piece of a query. */
export type HintChip = { readonly label: string; readonly insert: string };

/**
 * What the omnibox shows: help with the type and filter chips, a problem
 * of the query, a filter the server does not know for a kind, results on
 * their way, a failed search, or the result groups with the id of the
 * best result, which may still be those of the previous query while new
 * ones load.
 */
export type OmniboxContent =
  | {
      readonly kind: "hints";
      readonly types: readonly HintChip[];
      readonly filters: readonly HintChip[];
    }
  | { readonly kind: "problem"; readonly problem: QueryProblem }
  | { readonly kind: "unknown-filter" }
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "results";
      readonly groups: readonly ResultGroup[];
      readonly best: string | null;
      readonly isRefreshing: boolean;
    };

/**
 * The state of the global search: whether it is open, the query as
 * typed with its marks, and what it shows.
 */
export type OmniboxViewState = {
  readonly isOpen: boolean;
  /** The query without the filters its tags show. */
  readonly query: string;
  readonly marks: readonly QueryMark[];
  readonly content: OmniboxContent;
  /** The filters of the query, shown as tags before it. */
  readonly tags?: readonly OmniboxTag[];
};
