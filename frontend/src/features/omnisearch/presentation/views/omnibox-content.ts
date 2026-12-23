import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import type { IconGlyph } from "../../../../design-system/icons/icon-glyph.ts";
import type {
  OmniboxDetail,
  OmniboxHints,
  OmniboxItem,
  OmniboxProblem,
  OmniboxSection,
} from "../../../../design-system/organisms/omnibox/org-omnibox.tsx";
import type { OmniboxState as OmniboxStatus } from "../../../../design-system/organisms/omnibox/state/omnibox-state.ts";
import type {
  OmnisearchMessages,
  ProblemParts,
} from "../messages/omnisearch-messages";
import type {
  OmniboxContent,
  QueryProblem,
  QueryProblemCode,
  ResultDetail,
  ResultGroup,
  ResultItem,
  ResultKind,
} from "./omnibox-state";

/** The glyph of the results of each kind. */
const GLYPHS: Readonly<Record<ResultKind, IconGlyph>> = {
  member: glyphs.people,
  semester: glyphs.calendar,
  charge: glyphs.star,
  office: glyphs.star,
  file: glyphs.document,
};

/** Formats a day YYYY-MM-DD for a detail of a result. */
export type DayFormat = (day: string) => string;

/** Formats a count for a link to all results. */
export type CountFormat = (count: number) => string;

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
 * What the omnibox shows for its content, in words. A problem leaves out
 * results and help; onFix gets the fixed query.
 */
export function omniboxShown(
  content: OmniboxContent,
  messages: OmnisearchMessages,
  day: DayFormat,
  count: CountFormat,
  onFix: (fixed: string) => void,
): OmniboxShown {
  switch (content.kind) {
    case "hints":
      return {
        status: "idle",
        sections: [],
        hints: [
          { title: messages.hints.types, chips: content.types },
          { title: messages.hints.filters, chips: content.filters },
        ],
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
      const sections = content.groups.map((group) =>
        omniboxSection(group, messages, day, count),
      );
      return {
        status: content.isRefreshing ? "loading" : "ready",
        sections,
        ...(content.best === null ? {} : { best: content.best }),
      };
    }
  }
}

/** The problem texts, one for every code. */
type ProblemTexts = Readonly<
  Record<QueryProblemCode, (parts: ProblemParts) => string>
>;

/**
 * The problem as the omnibox explains it: what is wrong, and with a fix,
 * the likely meant spelling and a button that applies it.
 */
export function omniboxProblem(
  problem: QueryProblem,
  messages: OmnisearchMessages,
  onFix: (fixed: string) => void,
): OmniboxProblem {
  const texts: ProblemTexts = messages.problems;
  const title = texts[problem.code]({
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
  kinds: readonly ResultKind[],
  messages: OmnisearchMessages,
): string {
  const names = kinds.map((kind) => messages.kindNames[kind]);
  const last = names.pop();
  if (last === undefined) {
    return "";
  }
  return names.length === 0
    ? last
    : `${names.join(", ")} ${messages.and} ${last}`;
}

/**
 * A group as a section of the omnibox: a kind with its title, the link
 * to all its results, and a note when it could not be searched; related
 * results under the name of the best result. A section that shows a
 * guessed result says so in its note, after the note that it could not
 * be searched, if there is one.
 */
export function omniboxSection(
  group: ResultGroup,
  messages: OmnisearchMessages,
  day: DayFormat,
  count: CountFormat,
): OmniboxSection {
  const items = group.items.map((item) => omniboxItem(item, messages, day));
  const guessed = group.items.some((item) => item.isGuess)
    ? [messages.guessed]
    : [];
  switch (group.kind) {
    case "kind": {
      const title = messages.kinds[group.of];
      const notes = [
        ...(group.isUnavailable ? [messages.unavailable] : []),
        ...guessed,
      ];
      return {
        id: group.of,
        title,
        total: group.total,
        glyph: GLYPHS[group.of],
        items,
        ...(group.allHref === null || group.total === 0
          ? {}
          : {
              more: {
                label: messages.more(count(group.total), title),
                href: group.allHref,
              },
            }),
        ...(notes.length === 0 ? {} : { note: messages.notes(notes) }),
      };
    }
    case "related":
      return {
        id: "related",
        title: messages.related(group.to),
        total: group.items.length,
        glyph: glyphs.star,
        items,
        ...(guessed.length === 0 ? {} : { note: messages.notes(guessed) }),
      };
  }
}

function omniboxItem(
  item: ResultItem,
  messages: OmnisearchMessages,
  day: DayFormat,
): OmniboxItem {
  return {
    ...item,
    details: item.details.map((detail) => omniboxDetail(detail, messages, day)),
  };
}

/**
 * A detail of a result as the omnibox shows it: in words, with the parts
 * of a text that matched, such as of a Biername.
 */
export function omniboxDetail(
  detail: ResultDetail,
  messages: OmnisearchMessages,
  day: DayFormat,
): OmniboxDetail {
  const text = detailText(detail, messages, day);
  return detail.type === "text" && detail.highlights.length > 0
    ? { text, highlights: detail.highlights }
    : text;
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
