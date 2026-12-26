import { useEffect, useState } from "react";
import type { ViewName } from "../internal/catalogue";
import type { KeywordName, ParsedQuery, ProblemCode } from "../internal/model";
import { parseQuery } from "../internal/parser";
import { viewScope } from "../internal/suggestions";
import { useSearchQuery } from "./search-query-context";

/**
 * How long the search of a view waits after a keystroke before it asks
 * the server (PRD 011, ADR 043).
 */
export const VIEW_QUERY_DELAY_MS = 250;

/**
 * A marked part of a query for the search field: from start up to, not
 * including, end, in UTF-16 code units, and what the part is. It has the
 * shape of the design system's QueryMark.
 */
export type QueryMarkData = {
  readonly start: number;
  readonly end: number;
  readonly kind: "keyword" | "value" | "problem";
};

/**
 * Which general hint a view shows below its search field: none, that a
 * part of the query works only in the global search, or that the query
 * cannot be understood. The global search explains each problem.
 */
export type ViewQueryHint = "none" | "outside-view" | "invalid";

/**
 * The query of a view's search field (PRD 011, "Each view searches only
 * its own kind"). text is the query in the address. parsed is the query
 * as typed, for the field, its marks, the filter controls, and the hint;
 * settled is the query once typing has paused for VIEW_QUERY_DELAY_MS,
 * for the request. The caller writes the address after type and settle:
 * type for a keystroke, settle for a filter control, whose query is
 * requested at once. The typed text leads while the address catches up,
 * so the field never jumps back; a query from elsewhere, such as Back,
 * replaces it. The file explorer passes its open folder.
 */
export function useViewQuery(
  view: ViewName,
  text: string,
  folder?: string,
): {
  readonly parsed: ParsedQuery;
  readonly settled: ParsedQuery;
  readonly type: (text: string) => void;
  readonly settle: (text: string) => void;
} {
  const settings = useSearchQuery();
  const [draft, setDraft] = useState(text);
  const [settledText, setSettledText] = useState(text);
  // The address seen last, and the queries sent to it since it last
  // matched the field.
  const [known, setKnown] = useState(text);
  const [sent, setSent] = useState<readonly string[]>([]);
  if (text !== known) {
    setKnown(text);
    if (text === draft) {
      setSent([]);
    } else if (!sent.includes(text)) {
      setDraft(text);
      setSent([]);
    }
  }
  useEffect(() => {
    if (draft === settledText) {
      return;
    }
    const timer = setTimeout(() => setSettledText(draft), VIEW_QUERY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft, settledText]);
  const context = {
    scope: viewScope(view, folder),
    timeZone: settings.timeZone,
    today: settings.today,
  };
  const send = (next: string): void => {
    setDraft(next);
    setSent((previous) => [...previous, next]);
  };
  return {
    parsed: parseQuery(draft, context),
    settled: parseQuery(settledText, context),
    type: send,
    settle: (next) => {
      send(next);
      setSettledText(next);
    },
  };
}

/**
 * The marks of a query for its search field: each problem, then each
 * keyword with its value. Problems come first, so they win where marks
 * overlap.
 */
export function queryMarks(query: ParsedQuery): readonly QueryMarkData[] {
  const problems = query.problems.map((problem) => ({
    start: problem.start,
    end: problem.end,
    kind: "problem" as const,
  }));
  const keywords = query.tokens.flatMap((token): QueryMarkData[] => {
    if (token.type !== "keyword") {
      return [];
    }
    // The keyword runs from a leading "-" through its colon.
    const colon = token.start + (token.negated ? 1 : 0) + token.spelling.length;
    const keyword = {
      start: token.start,
      end: colon + 1,
      kind: "keyword" as const,
    };
    return colon + 1 < token.end
      ? [keyword, { start: colon + 1, end: token.end, kind: "value" as const }]
      : [keyword];
  });
  return [...problems, ...keywords];
}

/**
 * A query split for a search field with filter tags (ADR 049): text is
 * what the field shows, without the filters of the given keywords that
 * tags stand for, and marks are its marks. join puts those filters back
 * in front of a new text from the field, so the address keeps the whole
 * query. While typing, a filter at the very end stays text until a space
 * completes it.
 */
export type TagSplit = {
  readonly text: string;
  readonly marks: readonly QueryMarkData[];
  readonly join: (text: string) => string;
};

export function tagSplit(
  query: ParsedQuery,
  tagged: readonly KeywordName[],
  isTyping: boolean,
): TagSplit {
  const text = query.text;
  const hidden = query.tokens.filter(
    (token) =>
      token.type === "keyword" &&
      tagged.includes(token.keyword) &&
      !(isTyping && token.end === text.length),
  );
  // Each filter goes with the spaces after it, so no double space stays.
  const ranges = hidden.map((token) => ({
    start: token.start,
    end: token.end + (/^\s*/u.exec(text.slice(token.end))?.[0].length ?? 0),
  }));
  const removedBefore = (offset: number): number =>
    ranges
      .filter((range) => range.end <= offset)
      .reduce((sum, range) => sum + range.end - range.start, 0);
  const prefix = hidden.map((token) => text.slice(token.start, token.end));
  return {
    text: ranges.reduceRight(
      (shown, range) => shown.slice(0, range.start) + shown.slice(range.end),
      text,
    ),
    marks: queryMarks(query)
      .filter((mark) =>
        ranges.every(
          (range) => mark.end <= range.start || mark.start >= range.end,
        ),
      )
      .map((mark) => ({
        ...mark,
        start: mark.start - removedBefore(mark.start),
        end: mark.end - removedBefore(mark.start),
      })),
    join: (shown) => [...prefix, shown].filter((part) => part !== "").join(" "),
  };
}

/** The problems a view cannot search but the global search can. */
const OUTSIDE_VIEW: readonly ProblemCode[] = ["notAllowedInView", "orInView"];

/**
 * The general hint for a view's query: outside-view when every problem
 * is a part the global search understands, invalid for any other
 * problem, none without problems.
 */
export function viewQueryHint(query: ParsedQuery): ViewQueryHint {
  if (query.problems.length === 0) {
    return "none";
  }
  return query.problems.every((problem) => OUTSIDE_VIEW.includes(problem.code))
    ? "outside-view"
    : "invalid";
}
