import { describe, expect, it } from "vitest";
import {
  parseQuery,
  viewScope,
} from "../../../../core/search-query/public-api/search-query";
import {
  narrowsSemesters,
  guessesOf,
  semesterCriteriaOf,
  semesterMatchOf,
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

describe("withoutFilters", () => {
  it("removes the period and the sort, keeping the rest", () => {
    expect(withoutFilters("WS zeitraum:vergangen ab:2020 sort:start-auf")).toBe(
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
