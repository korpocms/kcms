import { describe, expect, it } from "vitest";
import {
  GLOBAL_SCOPE,
  keywordsFor,
  parseQuery,
} from "../../../../core/search-query/public-api/search-query";
import type {
  OmnisearchAnswer,
  OmnisearchResult,
  ResultTarget,
} from "../../domain/public-api/omnisearch-facade";
import {
  hintChips,
  type OmniboxLinks,
  type RequestProgress,
  omniboxContentOf,
  omnisearchRequestOf,
  queryProblemOf,
  resultGroups,
  viewQueryOf,
  withInserted,
} from "./omnibox-search";

const parsed = (text: string) =>
  parseQuery(text, {
    scope: GLOBAL_SCOPE,
    timeZone: "Europe/Berlin",
    today: "2026-12-23",
  });

const NO_TARGET: ResultTarget = {
  type: "member",
  id: null,
  directoryId: null,
  semesterId: null,
  positionId: null,
  memberId: null,
};

const LINKS: OmniboxLinks = {
  result: (target) => `/${target.type}/${target.id ?? target.semesterId}`,
  all: (kind, query, directoryId) =>
    kind === "semester"
      ? null
      : `/all/${kind}${directoryId === null ? "" : `/${directoryId}`}?q=${query}`,
};

const KEYWORDS = keywordsFor(GLOBAL_SCOPE);

const contentOf = (
  typed: ReturnType<typeof parsed>,
  settled: ReturnType<typeof parsed>,
  progress: RequestProgress,
) => omniboxContentOf(typed, settled, progress, KEYWORDS, LINKS);

function member(id: string, title: string): OmnisearchResult {
  return {
    kind: "member",
    title,
    details: [{ type: "text", value: "Bursch", highlights: [] }],
    highlights: [[0, 3]],
    score: 4,
    guessed: false,
    target: { ...NO_TARGET, id },
  };
}

function charge(semesterId: string, title: string): OmnisearchResult {
  return {
    kind: "charge",
    title,
    details: [{ type: "flag", value: "discharged", highlights: [] }],
    highlights: [],
    score: 3,
    guessed: false,
    target: {
      ...NO_TARGET,
      type: "assignment",
      semesterId,
      positionId: "p",
      memberId: "m-1",
    },
  };
}

const DOMENIK = member("m-1", "Domenik Weber");
const HANS = member("m-2", "Hans Weber");

const FOUND: OmnisearchAnswer = {
  kind: "found",
  best: null,
  kinds: [],
  related: [],
};

describe("omnisearchRequestOf", () => {
  it("asks every kind a query of words searches", () => {
    const request = omnisearchRequestOf(parsed("Weber"));
    expect(request?.kinds.map((entry) => entry.kind)).toEqual([
      "member",
      "semester",
      "charge",
      "office",
      "file",
    ]);
    expect(request?.kinds[0]?.criteria[0]?.words).toEqual(["Weber"]);
  });

  it("asks only the kinds a type names", () => {
    const request = omnisearchRequestOf(parsed("typ:datei Convent"));
    expect(request?.kinds.map((entry) => entry.kind)).toEqual(["file"]);
  });

  it("asks nothing for an empty or one-letter query", () => {
    expect(omnisearchRequestOf(parsed(""))).toBeNull();
    expect(omnisearchRequestOf(parsed(" W "))).toBeNull();
  });

  it("asks nothing for a query with problems", () => {
    expect(omnisearchRequestOf(parsed("mitlgied:Weber"))).toBeNull();
  });
});

describe("omniboxContentOf", () => {
  it("shows help while the field is empty, even before the query settled", () => {
    expect(
      contentOf(parsed(""), parsed("Weber"), { kind: "waiting" }),
    ).toMatchObject({ kind: "hints" });
  });

  it("shows help for a single letter", () => {
    expect(
      contentOf(parsed("W"), parsed("W"), { kind: "waiting" }),
    ).toMatchObject({ kind: "hints" });
  });

  it("shows the first problem with its fix instead of results", () => {
    const content = contentOf(
      parsed("mitlgied:Weber"),
      parsed("mitlgied:Weber"),
      { kind: "waiting" },
    );
    expect(content).toEqual({
      kind: "problem",
      problem: {
        code: "unknownKeyword",
        part: "mitlgied:Weber",
        keyword: "mitlgied:",
        value: "Weber",
        kinds: [],
        replacement: "mitglied:Weber",
        fixed: "mitglied:Weber",
      },
    });
  });

  it("is loading until the first answer, then shows it", () => {
    const query = parsed("Weber");
    expect(contentOf(query, query, { kind: "waiting" })).toEqual({
      kind: "loading",
    });
    expect(
      contentOf(query, query, {
        kind: "answered",
        text: "Weber",
        answer: FOUND,
        isStale: true,
      }),
    ).toEqual({
      kind: "results",
      groups: [],
      best: null,
      isRefreshing: true,
    });
  });

  it("reports a failed search", () => {
    const query = parsed("Weber");
    expect(contentOf(query, query, { kind: "failed" })).toEqual({
      kind: "failed",
    });
  });

  it("explains a filter the server does not know", () => {
    const query = parsed("Weber");
    expect(
      contentOf(query, query, {
        kind: "answered",
        text: "Weber",
        answer: { kind: "unknown-filter" },
        isStale: false,
      }),
    ).toEqual({ kind: "unknown-filter" });
  });
});

describe("queryProblemOf", () => {
  it("applies the fix to the part with the problem only", () => {
    const query = parsed("Convent typ:dattei");
    const problem = query.problems[0];
    expect(problem).toBeDefined();
    if (problem === undefined) {
      return;
    }
    expect(queryProblemOf(query.text, problem)).toMatchObject({
      code: "unknownType",
      keyword: "typ:",
      value: "dattei",
      fixed: "Convent typ:datei",
    });
  });

  it("reads the keyword of a negated filter without its minus", () => {
    const problem = queryProblemOf("-nach:01-12-2025", {
      start: 0,
      end: 16,
      code: "invalidDate",
    });
    expect(problem).toEqual({
      code: "invalidDate",
      part: "-nach:01-12-2025",
      keyword: "nach:",
      value: "01-12-2025",
      kinds: [],
    });
  });
});

describe("withInserted", () => {
  it("adds a chip after a space", () => {
    expect(withInserted("", "typ:mitglied ")).toBe("typ:mitglied ");
    expect(withInserted("Weber", "ordner:")).toBe("Weber ordner:");
    expect(withInserted("Weber ", "ordner:")).toBe("Weber ordner:");
  });
});

describe("resultGroups", () => {
  it("puts the best result first in its group, then what relates to it", () => {
    const { groups, best } = resultGroups(
      {
        kind: "found",
        best: DOMENIK,
        kinds: [
          {
            kind: "member",
            results: [HANS, DOMENIK],
            total: 7,
            isUnavailable: false,
            directoryId: null,
          },
          {
            kind: "charge",
            results: [charge("s-1", "Senior WS 2025/26")],
            total: 1,
            isUnavailable: false,
            directoryId: null,
          },
          // Hidden by permissions: empty, so no group.
          {
            kind: "semester",
            results: [],
            total: 0,
            isUnavailable: false,
            directoryId: null,
          },
          {
            kind: "file",
            results: [],
            total: 0,
            isUnavailable: true,
            directoryId: "d-1",
          },
        ],
        related: [charge("s-1", "Senior WS 2025/26")],
      },
      "Weber",
      LINKS,
    );
    expect(
      groups.map((group) => (group.kind === "kind" ? group.of : "related")),
    ).toEqual(["member", "related", "charge", "file"]);
    const [members, related, charges, files] = groups;
    expect(members?.items.map((item) => item.title)).toEqual([
      "Domenik Weber",
      "Hans Weber",
    ]);
    expect(best).toBe(members?.items[0]?.id);
    expect(members?.items[0]?.href).toBe("/member/m-1");
    expect(members).toMatchObject({ total: 7, allHref: "/all/member?q=Weber" });
    expect(related).toMatchObject({ kind: "related", to: "Domenik Weber" });
    expect(charges).toMatchObject({
      allHref: "/all/charge?q=Weber typ:charge",
    });
    expect(files).toMatchObject({
      items: [],
      isUnavailable: true,
      allHref: "/all/file/d-1?q=Weber",
    });
  });

  it("marks a guessed result, the best one too, and keeps detail highlights", () => {
    const guessed: OmnisearchResult = {
      ...DOMENIK,
      details: [{ type: "text", value: "Fuxmajor", highlights: [[0, 3]] }],
      guessed: true,
    };
    const { groups } = resultGroups(
      {
        kind: "found",
        best: guessed,
        kinds: [
          {
            kind: "member",
            results: [HANS, guessed],
            total: 2,
            isUnavailable: false,
            directoryId: null,
          },
        ],
        related: [],
      },
      "Webr",
      LINKS,
    );
    expect(groups[0]?.items.map((item) => [item.title, item.isGuess])).toEqual([
      ["Domenik Weber", true],
      ["Hans Weber", false],
    ]);
    expect(groups[0]?.items[0]?.details).toEqual([
      { type: "text", value: "Fuxmajor", highlights: [[0, 3]] },
    ]);
  });
});

describe("viewQueryOf", () => {
  it("drops the type for views of one kind, names it for the Chargen table", () => {
    expect(viewQueryOf("typ:mitglied Weber", "member")).toBe("Weber");
    expect(viewQueryOf("typ:amt Weber", "office")).toBe("typ:amt Weber");
    expect(viewQueryOf("Senior", "charge")).toBe("Senior typ:charge");
  });
});

describe("hintChips", () => {
  it("offers every type and the plain filters in German", () => {
    const { types, filters } = hintChips(KEYWORDS);
    expect(types.map((chip) => chip.label)).toEqual([
      "typ:mitglied",
      "typ:semester",
      "typ:position",
      "typ:charge",
      "typ:amt",
      "typ:datei",
    ]);
    const labels = filters.map((chip) => chip.label);
    expect(labels).toContain("mitglied:");
    expect(labels).toContain("nach:");
    expect(labels).not.toContain("geändert-nach:");
  });
});
