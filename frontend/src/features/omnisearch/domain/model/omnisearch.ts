/** A kind of result of the global search (PRD 011). */
export type OmnisearchKind =
  | "member"
  | "semester"
  | "charge"
  | "office"
  | "file";

/**
 * What one kind is searched for (ADR 042): every word, phrase, filter,
 * and date must match, no excluded word or phrase may. Filters carry
 * their canonical English names; several values of one filter mean OR.
 * Dates are inclusive days YYYY-MM-DD.
 */
export type OmnisearchCriteria = {
  readonly words: readonly string[];
  readonly phrases: readonly string[];
  readonly excluded: readonly string[];
  readonly filters: readonly {
    readonly name: string;
    readonly values: readonly string[];
    readonly negated: boolean;
  }[];
  readonly dates: readonly {
    readonly field: "start" | "end" | "uploaded" | "changed";
    readonly from?: string;
    readonly to?: string;
  }[];
  readonly sort?: {
    readonly field: string;
    readonly direction: "asc" | "desc";
  };
};

/**
 * What the global search asks for: per kind the criteria of the query,
 * one per OR group.
 */
export type OmnisearchRequest = {
  readonly kinds: readonly {
    readonly kind: OmnisearchKind;
    readonly criteria: readonly OmnisearchCriteria[];
  }[];
};

/**
 * A line under a result's title, as data: a text such as a name, a day
 * YYYY-MM-DD, a period "YYYY-MM-DD/YYYY-MM-DD" whose end is empty while
 * open, or a flag: left, died, or discharged. A text carries the parts
 * that matched as [start, end) in UTF-16 code units, such as of a
 * Biername; the other types carry none.
 */
export type ResultDetail = {
  readonly type: "text" | "date" | "period" | "flag";
  readonly value: string;
  readonly highlights: readonly (readonly [number, number])[];
};

/**
 * The page a result opens: a member, a semester, an assignment of a
 * position in a semester to a member, a folder, or a file in its folder
 * (directoryId null at the top of the Dateiablage).
 */
export type ResultTarget = {
  readonly type: "member" | "semester" | "assignment" | "directory" | "file";
  readonly id: string | null;
  readonly directoryId: string | null;
  readonly semesterId: string | null;
  readonly positionId: string | null;
  readonly memberId: string | null;
};

/**
 * A result: its title, the parts of the title that matched as
 * [start, end) in UTF-16 code units, its details, its score, the page
 * it opens, and whether it was guessed: found only because its name is
 * written or sounds similar to the words.
 */
export type OmnisearchResult = {
  readonly kind: OmnisearchKind;
  readonly title: string;
  readonly details: readonly ResultDetail[];
  readonly highlights: readonly (readonly [number, number])[];
  readonly score: number;
  readonly target: ResultTarget;
  readonly guessed: boolean;
};

/**
 * The results of one kind: the best few, the number of all, and whether
 * the kind could not be searched right now. A kind the caller may not see
 * comes back empty, like one without results. directoryId is the folder
 * all results lie in when the query's ordner: names exactly one.
 */
export type KindResults = {
  readonly kind: OmnisearchKind;
  readonly results: readonly OmnisearchResult[];
  readonly total: number;
  readonly isUnavailable: boolean;
  readonly directoryId: string | null;
};

/**
 * The answer of the global search: the single best result, the results
 * per kind ordered by their best result, and up to three results related
 * to the best one, such as the Chargen of a member. unknown-filter means
 * the server does not know a filter of the query for one of the kinds.
 */
export type OmnisearchAnswer =
  | {
      readonly kind: "found";
      readonly best: OmnisearchResult | null;
      readonly kinds: readonly KindResults[];
      readonly related: readonly OmnisearchResult[];
    }
  | { readonly kind: "unknown-filter" };
