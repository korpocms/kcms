import {
  criteriaFor,
  type ParsedQuery,
  type Problem,
} from "../../../../core/search-query/public-api/search-query";
import type {
  OmnisearchAnswer,
  OmnisearchRequest,
} from "../../domain/public-api/omnisearch-facade";
import type { OmniboxContent, QueryProblem } from "../views/omnibox-view";

/**
 * How many letters a query needs before the omnibox searches; a single
 * letter would match nearly everything.
 */
export const MIN_QUERY_LENGTH = 2;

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
): OmniboxContent {
  if (typed.text.trim() === "") {
    return { kind: "hints" };
  }
  const problem = settled.problems[0];
  if (problem !== undefined) {
    return { kind: "problem", problem: queryProblemOf(settled.text, problem) };
  }
  if (settled.text.trim().length < MIN_QUERY_LENGTH) {
    return { kind: "hints" };
  }
  if (omnisearchRequestOf(settled) === null) {
    return {
      kind: "results",
      text: settled.text,
      answer: { kind: "found", best: null, kinds: [], related: [] },
      isRefreshing: false,
    };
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
            text: progress.text,
            answer: progress.answer,
            isRefreshing: progress.isStale,
          };
      }
  }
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
    kinds: problem.kinds ?? [],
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
