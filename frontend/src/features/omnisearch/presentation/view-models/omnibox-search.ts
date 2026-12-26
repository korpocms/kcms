import {
  criteriaFor,
  isGlobalKind,
  type KeywordSuggestion,
  type ParsedQuery,
  type Problem,
  withKeyword,
} from "../../../../core/search-query/public-api/search-query";
import type {
  OmnisearchAnswer,
  OmnisearchKind,
  OmnisearchRequest,
  OmnisearchResult,
  ResultTarget,
} from "../../domain/public-api/omnisearch-facade";
import type {
  HintChip,
  OmniboxContent,
  QueryProblem,
  ResultGroup,
  ResultItem,
} from "../views/omnibox-state";

/**
 * How many letters a query needs before the omnibox searches; a single
 * letter would match nearly everything.
 */
export const MIN_QUERY_LENGTH = 2;

/**
 * Where results lead, which the app knows: the page a result opens, and
 * the view that lists every result of a kind for a query, or null where
 * the user cannot use that view.
 */
export type OmniboxLinks = {
  readonly result: (target: ResultTarget) => string;
  readonly all: (
    kind: OmnisearchKind,
    query: string,
    directoryId: string | null,
  ) => string | null;
};

/**
 * The request of the global search for a query: per kind the query
 * searches, the criteria of its OR groups. Null when it searches no
 * kind, such as a query that is too short or has problems.
 */
export function omnisearchRequestOf(
  query: ParsedQuery,
): OmnisearchRequest | null {
  if (
    query.text.trim().length < MIN_QUERY_LENGTH ||
    query.problems.length > 0
  ) {
    return null;
  }
  const kinds = query.kinds
    .filter(isGlobalKind)
    .map((kind) => ({ kind, criteria: criteriaFor(query, kind) }))
    .filter((entry) => entry.criteria.length > 0);
  return kinds.length === 0 ? null : { kinds };
}

/**
 * What the request of a query brought so far: nothing yet, a failure, or
 * the answer, which may still be that of the previous query while the
 * new one loads.
 */
export type RequestProgress =
  | { readonly kind: "waiting" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "answered";
      readonly text: string;
      readonly answer: OmnisearchAnswer;
      readonly isStale: boolean;
    };

/**
 * What the omnibox shows (PRD 011): help while the field is empty or
 * holds a single letter, the first problem of a query that cannot be
 * understood, otherwise the results of the query once typing paused.
 * typed is the query as typed, settled the one searched for.
 */
export function omniboxContentOf(
  typed: ParsedQuery,
  settled: ParsedQuery,
  progress: RequestProgress,
  keywords: readonly KeywordSuggestion[],
  links: OmniboxLinks,
): OmniboxContent {
  if (typed.text.trim() === "") {
    return { kind: "hints", ...hintChips(keywords) };
  }
  const problem = settled.problems[0];
  if (problem !== undefined) {
    return { kind: "problem", problem: queryProblemOf(settled.text, problem) };
  }
  if (settled.text.trim().length < MIN_QUERY_LENGTH) {
    return { kind: "hints", ...hintChips(keywords) };
  }
  if (omnisearchRequestOf(settled) === null) {
    return { kind: "results", groups: [], best: null, isRefreshing: false };
  }
  switch (progress.kind) {
    case "waiting":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "answered":
      switch (progress.answer.kind) {
        case "unknown-filter":
          return { kind: "unknown-filter" };
        case "found":
          return {
            kind: "results",
            ...resultGroups(progress.answer, progress.text, links),
            isRefreshing: progress.isStale,
          };
      }
  }
}

/**
 * The chips of the empty omnibox: every type to search for, then the
 * filters, the plain date keywords, and sort:, each in German.
 */
export function hintChips(keywords: readonly KeywordSuggestion[]): {
  readonly types: readonly HintChip[];
  readonly filters: readonly HintChip[];
} {
  const type = keywords.find((keyword) => keyword.keyword === "type");
  const types = (type?.values ?? []).map((value) => ({
    label: `${type?.de}:${value.de}`,
    insert: `${type?.de}:${value.de} `,
  }));
  const filters = keywords
    .filter(
      (keyword) =>
        keyword.keyword !== "type" &&
        !keyword.keyword.startsWith("changed-") &&
        !keyword.keyword.startsWith("ends-"),
    )
    .map((keyword) => ({ label: `${keyword.de}:`, insert: `${keyword.de}:` }));
  return { types, filters };
}

/** The answer of a search that found results. */
type FoundAnswer = Extract<OmnisearchAnswer, { readonly kind: "found" }>;

/**
 * The groups of a found answer (PRD 011): one per kind in the order of
 * the answer, the best result first in its group, and the results
 * related to the best one in a group right after it. A kind without
 * results is left out, so a kind the user may not see looks like one
 * without results; a kind that could not be searched stays, to say so.
 * Each kind links to the view of all its results with the query of that
 * view: without types for the views of one kind, with the kind's type
 * for the table of Chargen und Ämter.
 */
export function resultGroups(
  answer: FoundAnswer,
  text: string,
  links: OmniboxLinks,
): { readonly groups: readonly ResultGroup[]; readonly best: string | null } {
  const best = answer.best;
  const bestId = best === null ? null : resultId(best);
  const item = (result: OmnisearchResult): ResultItem => ({
    id: resultId(result),
    title: result.title,
    details: result.details,
    highlights: result.highlights,
    isGuess: result.guessed,
    href: links.result(result.target),
  });
  const groups = answer.kinds.flatMap((kind): ResultGroup[] => {
    if (kind.results.length === 0 && !kind.isUnavailable) {
      return [];
    }
    const holdsBest = best !== null && best.kind === kind.kind;
    const results = holdsBest
      ? [best, ...kind.results.filter((result) => resultId(result) !== bestId)]
      : kind.results;
    const group: ResultGroup = {
      kind: "kind",
      of: kind.kind,
      total: kind.total,
      items: results.map(item),
      allHref: links.all(
        kind.kind,
        viewQueryOf(text, kind.kind),
        kind.directoryId,
      ),
      isUnavailable: kind.isUnavailable,
    };
    return holdsBest && answer.related.length > 0
      ? [
          group,
          { kind: "related", to: best.title, items: answer.related.map(item) },
        ]
      : [group];
  });
  return { groups, best: bestId };
}

/**
 * The query of the view that lists every result of a kind: the views of
 * members, semesters, and files fix their kind, so the type goes; the
 * table of Chargen und Ämter lists both, so the type names the kind.
 */
export function viewQueryOf(text: string, kind: OmnisearchKind): string {
  switch (kind) {
    case "charge":
    case "office":
      return withKeyword(text, "type", [kind]).trim();
    case "member":
    case "semester":
    case "file":
      return withKeyword(text, "type", null).trim();
  }
}

/**
 * The identity of a result within the answer: its kind and everything
 * its target names.
 */
export function resultId(result: OmnisearchResult): string {
  const target = result.target;
  return [
    result.kind,
    target.type,
    target.id,
    target.directoryId,
    target.semesterId,
    target.positionId,
    target.memberId,
  ]
    .map((part) => part ?? "")
    .join(":");
}

/**
 * A problem of a query with the parts its message names: the part as
 * typed, its keyword with the colon, the value after the colon without
 * quotes, and the query with the fix applied, if there is a fix.
 */
export function queryProblemOf(text: string, problem: Problem): QueryProblem {
  const part = text.slice(problem.start, problem.end);
  const unsigned = part.startsWith("-") ? part.slice(1) : part;
  const colon = unsigned.indexOf(":");
  const keyword = colon < 0 ? unsigned : unsigned.slice(0, colon + 1);
  const value = colon < 0 ? "" : unsigned.slice(colon + 1).replace(/"/g, "");
  const fix = problem.fix;
  return {
    code: problem.code,
    part,
    keyword,
    value,
    kinds: (problem.kinds ?? []).filter(isGlobalKind),
    ...(fix === undefined
      ? {}
      : {
          replacement: fix.replacement,
          fixed: `${text.slice(0, problem.start)}${fix.replacement}${text.slice(problem.end)}`,
        }),
  };
}

/**
 * The query with a piece, such as a keyword from a chip, added at its
 * end, separated by a space from what was typed.
 */
export function withInserted(text: string, piece: string): string {
  return text === "" || /\s$/.test(text)
    ? `${text}${piece}`
    : `${text} ${piece}`;
}
