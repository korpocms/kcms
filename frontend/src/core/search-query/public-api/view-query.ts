import { useEffect, useState } from "react";
import type { ViewName } from "../internal/catalogue";
import type {
  KeywordName,
  ParsedQuery,
  Problem,
  Token,
} from "../internal/model";
import { parseQuery } from "../internal/parser";
import { withKeyword } from "../internal/serializer";
import { readValues } from "../internal/tokenizer";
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
 * The query of a view's search field (PRD 011, "Each view searches only
 * its own kind"). text is the query in the address. parsed is the query
 * as typed, for the field, its marks, the filter controls, and the hint;
 * settled is the query once typing has paused for VIEW_QUERY_DELAY_MS,
 * for the request. The caller writes the address after type and settle:
 * type for a keystroke, settle for a filter control, whose query is
 * requested at once. The typed text leads while the address catches up,
 * so the field never jumps back; a query from elsewhere, such as Back,
 * replaces it. The file explorer passes its open folder. settled
 * leaves out the parts of the query that do not apply, those the parser
 * finds and moreProblems, so the rest still searches (PRD 011, "A part
 * that does not apply").
 */
export function useViewQuery(
  view: ViewName,
  text: string,
  folder?: string,
  moreProblems: (query: ParsedQuery) => readonly QueryRange[] = () => [],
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
  const typed = parseQuery(settledText, context);
  return {
    parsed: parseQuery(draft, context),
    settled: parseQuery(
      withoutRanges(settledText, [
        ...partProblems(typed),
        ...moreProblems(typed),
      ]),
      context,
    ),
    type: send,
    settle: (next) => {
      send(next);
      setSettledText(next);
    },
  };
}

/**
 * The marks of a query for its search field: each problem, then each
 * keyword with its value that has none.
 */
export function queryMarks(query: ParsedQuery): readonly QueryMarkData[] {
  const problems = query.problems.map((problem) => ({
    start: problem.start,
    end: problem.end,
    kind: "problem" as const,
  }));
  const keywords = query.tokens.flatMap((token): QueryMarkData[] => {
    // A keyword with a problem, such as one the view lacks, is marked as
    // the problem alone, so it never looks like it applies.
    if (
      token.type !== "keyword" ||
      query.problems.some(
        (problem) => problem.start < token.end && problem.end > token.start,
      )
    ) {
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
 * query. parts, such as those that do not apply, leave the text too.
 * While typing, a filter or part at the very end stays text until a
 * space completes it.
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
  parts: readonly QueryRange[] = [],
): TagSplit {
  const text = query.text;
  const hidden = merged([
    ...query.tokens.filter(
      (token) => token.type === "keyword" && tagged.includes(token.keyword),
    ),
    ...parts,
  ]).filter((range) => !(isTyping && range.end === text.length));
  // Each filter goes with the spaces after it, so no double space stays.
  const ranges = hidden.map((range) => ({
    start: range.start,
    end: range.end + (/^\s*/u.exec(text.slice(range.end))?.[0].length ?? 0),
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

/** A part of a query, from start up to, not including, end. */
export type QueryRange = { readonly start: number; readonly end: number };

/**
 * The problems that a part of the query has, which a view leaves out
 * and shows as a red chip: all but too many alternatives, which only the
 * whole query has.
 */
export function partProblems(query: ParsedQuery): readonly Problem[] {
  return query.problems.filter(
    (problem) => problem.code !== "tooManyAlternatives",
  );
}

/** The text without the ranges, each with the spaces after it. */
export function withoutRanges(
  text: string,
  ranges: readonly QueryRange[],
): string {
  return merged(ranges)
    .reverse()
    .reduce(
      (rest, range) =>
        rest.slice(0, range.start) + rest.slice(range.end).replace(/^\s+/u, ""),
      text,
    )
    .trim();
}

/** The ranges in order, overlapping ones joined. */
function merged(ranges: readonly QueryRange[]): QueryRange[] {
  return [...ranges]
    .sort((a, b) => a.start - b.start)
    .reduce<QueryRange[]>((joined, range) => {
      const last = joined.at(-1);
      if (last !== undefined && range.start <= last.end) {
        joined[joined.length - 1] = {
          start: last.start,
          end: Math.max(last.end, range.end),
        };
        return joined;
      }
      return [...joined, range];
    }, []);
}

/**
 * A filter of the global search shown as a tag (PRD 011, "One wording
 * for every tag"): its keyword and values as typed, such as "typ" and
 * "datei", whether it is excluded, and its values as text to edit. write
 * gives the query with edited values, remove the query without it.
 */
export type GlobalTag = {
  readonly id: string;
  readonly name: string;
  readonly value: string;
  readonly isNegated: boolean;
  readonly text: string;
  readonly write: (text: string) => string;
  readonly remove: () => string;
};

/**
 * The tags of a query of the global search and the field's text without
 * them. Every filter is a tag, one per keyword and sign, except while it
 * is typed at the end, while a part of it does not apply, and beside OR,
 * which joins it to its neighbour in the text.
 */
export function globalTags(query: ParsedQuery): {
  readonly split: TagSplit;
  readonly tags: readonly GlobalTag[];
} {
  const tokens = query.tokens;
  const besideOr = (index: number): boolean =>
    tokens[index - 1]?.type === "or" || tokens[index + 1]?.type === "or";
  const isTag = (token: Token, index: number): boolean =>
    token.type === "keyword" &&
    token.value !== "" &&
    token.end !== query.text.length &&
    !besideOr(index) &&
    !query.problems.some(
      (problem) => problem.start < token.end && problem.end > token.start,
    );
  const keywords = tokens.flatMap((token) =>
    token.type === "keyword" ? [token.keyword] : [],
  );
  // A tag takes every filter of its keyword out of the text, so a keyword
  // with one filter that stays text keeps all of them as text.
  const tagged = [...new Set(keywords)].filter((keyword) =>
    tokens.every(
      (token, index) =>
        token.type !== "keyword" ||
        token.keyword !== keyword ||
        isTag(token, index),
    ),
  );
  const groups = new Map<string, Extract<Token, { type: "keyword" }>[]>();
  for (const token of tokens) {
    if (token.type === "keyword" && tagged.includes(token.keyword)) {
      const id = `${token.negated ? "-" : ""}${token.keyword}`;
      groups.set(id, [...(groups.get(id) ?? []), token]);
    }
  }
  return {
    split: tagSplit(query, tagged, false),
    tags: [...groups].flatMap(([id, group]) => {
      const first = group[0];
      if (first === undefined) {
        return [];
      }
      const sign = first.negated ? "excluded" : "included";
      const values = group.flatMap((token) => token.values);
      return [
        {
          id,
          name: first.spelling,
          value: values.join(", "),
          isNegated: first.negated,
          text: values.join(","),
          write: (text: string) => {
            const edited = readValues(text);
            return withKeyword(
              query.text,
              first.keyword,
              edited.length === 0 ? null : edited,
              sign,
            );
          },
          remove: () => withKeyword(query.text, first.keyword, null, sign),
        },
      ];
    }),
  };
}
