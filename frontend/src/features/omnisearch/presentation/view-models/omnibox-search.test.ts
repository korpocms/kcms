import { describe, expect, it } from "vitest";
import {
  GLOBAL_SCOPE,
  parseQuery,
} from "../../../../core/search-query/public-api/search-query";
import type { OmnisearchAnswer } from "../../domain/public-api/omnisearch-facade";
import {
  omniboxContentOf,
  omnisearchRequestOf,
  queryProblemOf,
  withInserted,
} from "./omnibox-search";

const parsed = (text: string) =>
  parseQuery(text, {
    scope: GLOBAL_SCOPE,
    timeZone: "Europe/Berlin",
    today: "2026-12-23",
  });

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
      omniboxContentOf(parsed(""), parsed("Weber"), { kind: "waiting" }),
    ).toEqual({ kind: "hints" });
  });

  it("shows help for a single letter", () => {
    expect(
      omniboxContentOf(parsed("W"), parsed("W"), { kind: "waiting" }),
    ).toEqual({ kind: "hints" });
  });

  it("shows the first problem with its fix instead of results", () => {
    const content = omniboxContentOf(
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
    expect(omniboxContentOf(query, query, { kind: "waiting" })).toEqual({
      kind: "loading",
    });
    expect(
      omniboxContentOf(query, query, {
        kind: "answered",
        text: "Weber",
        answer: FOUND,
        isStale: true,
      }),
    ).toEqual({
      kind: "results",
      text: "Weber",
      answer: FOUND,
      isRefreshing: true,
    });
  });

  it("reports a failed search", () => {
    const query = parsed("Weber");
    expect(omniboxContentOf(query, query, { kind: "failed" })).toEqual({
      kind: "failed",
    });
  });

  it("explains a filter the server does not know", () => {
    const query = parsed("Weber");
    expect(
      omniboxContentOf(query, query, {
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
