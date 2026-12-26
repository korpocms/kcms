import { describe, expect, it } from "vitest";
import {
  parseQuery,
  viewScope,
} from "../../../../core/search-query/public-api/search-query";
import {
  narrowsSemesters,
  orderChoiceOf,
  periodChoiceOf,
  guessesOf,
  semesterCriteriaOf,
  semesterMatchOf,
  withOrderChoice,
  withPeriodChoice,
  withoutFilters,
} from "./semester-search";

const parsed = (text: string) =>
  parseQuery(text, {
    scope: viewScope("semesters"),
    timeZone: "Europe/Berlin",
    today: "2026-12-23",
  });

describe("semesterCriteriaOf", () => {
  it("asks for every semester newest first for an empty query", () => {
    const criteria = semesterCriteriaOf(parsed(""));
    expect(criteria).toEqual({
      words: [],
      phrases: [],
      excluded: [],
      starts: [],
      ends: [],
      sort: { field: "start", direction: "desc" },
    });
    expect(narrowsSemesters(criteria)).toBe(false);
  });

  it("sends words, phrases, and excluded texts, keeping the start order", () => {
    const criteria = semesterCriteriaOf(parsed('WS "SS 2025" -2024'));
    expect(criteria).toMatchObject({
      words: ["WS"],
      phrases: ["SS 2025"],
      excluded: ["2024"],
      sort: { field: "start", direction: "desc" },
    });
    expect(narrowsSemesters(criteria)).toBe(true);
  });

  it("sends start and end filters as ranges", () => {
    const criteria = semesterCriteriaOf(parsed("ab:2024 endet-vor:heute"));
    expect(criteria.starts).toEqual([{ from: "2024-01-01" }]);
    expect(criteria.ends).toEqual([{ to: "2026-12-22" }]);
    expect(narrowsSemesters(criteria)).toBe(true);
  });

  it("sorts oldest first for sort:start-auf", () => {
    expect(semesterCriteriaOf(parsed("sort:start-auf")).sort).toEqual({
      field: "start",
      direction: "asc",
    });
  });
});

describe("the period menu", () => {
  it("reads the period from the end filter", () => {
    expect(periodChoiceOf(parsed("WS"))).toBe("all");
    expect(periodChoiceOf(parsed("endet-ab:heute"))).toBe("upcoming");
    expect(periodChoiceOf(parsed("ends-before:today"))).toBe("past");
    expect(periodChoiceOf(parsed("endet-nach:2024"))).toBe("custom");
    expect(periodChoiceOf(parsed("-endet-ab:heute"))).toBe("custom");
    expect(periodChoiceOf(parsed("endet-ab:heute endet-bis:2027"))).toBe(
      "custom",
    );
  });

  it("is not changed by a start filter", () => {
    expect(periodChoiceOf(parsed("ab:2024"))).toBe("all");
  });

  it("writes its choice in place of every end filter", () => {
    expect(withPeriodChoice("WS", "upcoming")).toBe("WS endet-ab:heute");
    expect(withPeriodChoice("WS endet-ab:heute", "past")).toBe(
      "WS endet-vor:heute",
    );
    expect(withPeriodChoice("endet-nach:2024 WS", "all")).toBe("WS");
  });
});

describe("the order menu", () => {
  it("reads the order from sort:", () => {
    expect(orderChoiceOf(parsed(""))).toBe("newest");
    expect(orderChoiceOf(parsed("sort:start"))).toBe("newest");
    expect(orderChoiceOf(parsed("sort:start-auf"))).toBe("oldest");
  });

  it("writes the order chosen, also the default", () => {
    expect(withOrderChoice("WS", "oldest")).toBe("WS sort:start-auf");
    expect(withOrderChoice("WS sort:start-auf", "newest")).toBe(
      "WS sort:start-ab",
    );
  });
});

describe("withoutFilters", () => {
  it("removes the end filters and the sort, keeping the rest", () => {
    expect(withoutFilters("WS endet-vor:heute ab:2020 sort:start-auf")).toBe(
      "WS ab:2020",
    );
  });
});

describe("semesterMatchOf", () => {
  const semester = {
    id: "sem-1",
    displayName: "WS 2026/27",
    startsOn: "2026-10-01",
    endsOn: null,
    highlights: [[3, 7] as const],
    guessed: false,
  };

  it("shows a match in the match look", () => {
    expect(semesterMatchOf(semester)).toEqual({
      highlights: [[3, 7]],
      isGuess: false,
    });
  });

  it("shows a guess in the guess look", () => {
    expect(semesterMatchOf({ ...semester, guessed: true }).isGuess).toBe(true);
  });

  it("tells whether some results are guesses", () => {
    expect(guessesOf([semester])).toBe("none");
    expect(guessesOf([semester, { ...semester, guessed: true }])).toBe("some");
  });
});
