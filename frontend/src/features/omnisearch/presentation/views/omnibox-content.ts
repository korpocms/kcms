import {
  type KeywordSuggestion,
  withKeyword,
} from "../../../../core/search-query/public-api/search-query";
import type {
  OmniboxHints,
  OmniboxItem,
  OmniboxProblem,
  OmniboxSection,
} from "../../../../design-system/organisms/omnibox/org-omnibox.tsx";
import type { OmniboxState as OmniboxStatus } from "../../../../design-system/organisms/omnibox/state/omnibox-state.ts";
import type {
  OmnisearchAnswer,
  OmnisearchKind,
  OmnisearchResult,
  ResultDetail,
  ResultTarget,
} from "../../domain/public-api/omnisearch-facade";
import type { OmnisearchMessages } from "../messages/omnisearch-messages";
import type { OmniboxContent, QueryProblem } from "./omnibox-view";

/**
 * Where results lead, which the app knows: the page a result opens, and
 * the view that lists all results of a kind for a query, or null where
 * the user cannot use that view.
 */
export type OmniboxLinks = {
  readonly result: (target: ResultTarget) => string;
  readonly all: (kind: OmnisearchKind, query: string) => string | null;
};

/** Formats a day YYYY-MM-DD for a detail of a result. */
export type DayFormat = (day: string) => string;

/** The answer of a search that found results. */
type FoundAnswer = Extract<OmnisearchAnswer, { readonly kind: "found" }>;

/**
 * The parts of the omnibox that change with what it shows: its status,
 * the result sections with the best result, the help chips and example,
 * and the problem of the query with its fix.
 */
export type OmniboxShown = {
  readonly status: OmniboxStatus;
  readonly sections: readonly OmniboxSection[];
  readonly best?: string;
  readonly hints?: readonly OmniboxHints[];
  readonly example?: { readonly text: string; readonly query: string };
  readonly problem?: OmniboxProblem;
};

/**
 * What the omnibox shows for its content. Help shows the keywords of the
 * global search as chips; a problem leaves out results and help.
 */
export function omniboxShown(
  content: OmniboxContent,
  keywords: readonly KeywordSuggestion[],
  messages: OmnisearchMessages,
  day: DayFormat,
  links: OmniboxLinks,
  onFix: (fixed: string) => void,
): OmniboxShown {
  switch (content.kind) {
    case "hints":
      return {
        status: "idle",
        sections: [],
        hints: omniboxHints(keywords, messages),
        example: messages.example,
      };
    case "problem":
      return {
        status: "idle",
        sections: [],
        problem: omniboxProblem(content.problem, messages, onFix),
      };
    case "unknown-filter":
      return {
        status: "idle",
        sections: [],
        problem: { title: messages.unknownFilter },
      };
    case "loading":
      return { status: "loading", sections: [] };
    case "failed":
      return { status: "failed", sections: [] };
    case "results": {
      const found = omniboxSections(
        content.answer,
        content.text,
        messages,
        day,
        links,
      );
      return {
        status: content.isRefreshing ? "loading" : "ready",
        ...found,
      };
    }
  }
}

/**
 * The chips of the empty omnibox: every type to search for, then the
 * filters, the plain date keywords, and sort:, each in German.
 */
export function omniboxHints(
  keywords: readonly KeywordSuggestion[],
  messages: OmnisearchMessages,
): readonly OmniboxHints[] {
  const type = keywords.find((keyword) => keyword.keyword === "type");
  const types = (type?.values ?? []).map((value) => ({
    label: `${type?.de ?? "typ"}:${value.de}`,
    insert: `${type?.de ?? "typ"}:${value.de} `,
  }));
  const filters = keywords
    .filter(
      (keyword) =>
        keyword.keyword !== "type" &&
        !keyword.keyword.startsWith("changed-") &&
        !keyword.keyword.startsWith("ends-"),
    )
    .map((keyword) => ({
      label: `${keyword.de}:`,
      insert: `${keyword.de}:`,
    }));
  return [
    { title: messages.hints.types, chips: types },
    { title: messages.hints.filters, chips: filters },
  ];
}

/**
 * The problem as the omnibox explains it: what is wrong, and with a fix,
 * the likely meant spelling and a button that applies it.
 */
export function omniboxProblem(
  problem: QueryProblem,
  messages: OmnisearchMessages,
  onFix: (fixed: string) => void,
): OmniboxProblem {
  const title = messages.problems[problem.code]({
    part: problem.part,
    keyword: problem.keyword,
    value: problem.value,
    kinds: kindNames(problem.kinds, messages),
  });
  const { replacement, fixed } = problem;
  if (replacement === undefined || fixed === undefined) {
    return { title };
  }
  return {
    title,
    detail: messages.meant(replacement),
    fix: { label: messages.fix, onPress: () => onFix(fixed) },
  };
}

/** Kinds as a problem names them, such as "Mitglieder und Dateien". */
function kindNames(
  kinds: readonly OmnisearchKind[],
  messages: OmnisearchMessages,
): string {
  const names = kinds.map((kind) => messages.kindNames[kind]);
  const last = names.pop();
  return last === undefined
    ? ""
    : names.length === 0
      ? last
      : `${names.join(", ")} ${messages.and} ${last}`;
}

/**
 * The sections of a found answer (PRD 011): one per kind in the order of
 * the answer, the best result first in its section and set apart, and
 * the results related to the best one in a section right after it. A
 * kind without results is left out, so a kind the user may not see looks
 * like one without results; a kind that could not be searched says so.
 * Each section links to all results of its kind where the user can open
 * that view, with the query without its types, which the view fixes.
 */
export function omniboxSections(
  answer: FoundAnswer,
  text: string,
  messages: OmnisearchMessages,
  day: DayFormat,
  links: OmniboxLinks,
): { readonly sections: readonly OmniboxSection[]; readonly best?: string } {
  const best = answer.best;
  const bestId = best === null ? undefined : resultId(best);
  const viewQuery = withKeyword(text, "type", null).trim();
  const item = (result: OmnisearchResult): OmniboxItem => ({
    id: resultId(result),
    title: result.title,
    details: result.details.map((detail) => detailText(detail, messages, day)),
    highlights: result.highlights,
    href: links.result(result.target),
  });
  const sections = answer.kinds.flatMap((kind): OmniboxSection[] => {
    if (kind.results.length === 0 && !kind.isUnavailable) {
      return [];
    }
    const holdsBest =
      best !== null && bestId !== undefined && best.kind === kind.kind;
    const results = holdsBest
      ? [best, ...kind.results.filter((result) => resultId(result) !== bestId)]
      : kind.results;
    const href = links.all(kind.kind, viewQuery);
    const title = messages.kinds[kind.kind];
    const section: OmniboxSection = {
      id: kind.kind,
      title,
      total: kind.total,
      items: results.map(item),
      ...(href === null || kind.total === 0
        ? {}
        : { more: { label: messages.more(String(kind.total), title), href } }),
      ...(kind.isUnavailable ? { note: messages.unavailable } : {}),
    };
    if (!holdsBest || answer.related.length === 0) {
      return [section];
    }
    return [
      section,
      {
        id: "related",
        title: messages.related(best.title),
        total: answer.related.length,
        items: answer.related.map(item),
      },
    ];
  });
  return bestId === undefined ? { sections } : { sections, best: bestId };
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
 * A detail of a result in words: a text as it is, a day and a period
 * formatted, an open period as "seit …", and a flag as its word, such
 * as ausgetreten.
 */
export function detailText(
  detail: ResultDetail,
  messages: OmnisearchMessages,
  day: DayFormat,
): string {
  switch (detail.type) {
    case "text":
      return detail.value;
    case "date":
      return day(detail.value);
    case "period": {
      const [from = "", to = ""] = detail.value.split("/");
      return to === ""
        ? messages.openPeriod(day(from))
        : messages.period(day(from), day(to));
    }
    case "flag":
      return messages.flags[detail.value] ?? detail.value;
  }
}
