import { describe, expect, it } from "vitest";
import {
  parseQuery,
  viewScope,
} from "../../../../core/search-query/public-api/search-query";
import {
  memberCriteriaOf,
  narrowsMembers,
  sortChoiceOf,
  statusChoiceOf,
  withSortChoice,
  withStatusChoice,
  withoutFilters,
} from "./member-search";

const parsed = (text: string) =>
  parseQuery(text, {
    scope: viewScope("members"),
    timeZone: "Europe/Berlin",
    today: "2026-12-23",
  });

const STATUSES = [
  { id: "s-1", displayName: "Fux" },
  { id: "s-2", displayName: "Alter Herr" },
  { id: "s-3", displayName: "Bursch" },
];

const ALL = { names: [], none: false, negated: false };
const BY_NAME = { field: "name", direction: "asc" };

const one = (name: string) =>
  ({ kind: "some", names: [name], none: false }) as const;

const SOME = {
  kind: "some",
  names: ["Bursch", "Alter Herr"],
  none: true,
} as const;

describe("memberCriteriaOf", () => {
  it("asks for every member by name for an empty query", () => {
    const criteria = memberCriteriaOf(parsed(""));
    expect(criteria).toEqual({
      words: [],
      phrases: [],
      excluded: [],
      statuses: ALL,
      sort: BY_NAME,
    });
    expect(criteria !== null && narrowsMembers(criteria)).toBe(false);
  });

  it("sends words, phrases, and excluded texts, keeping the name order", () => {
    const criteria = memberCriteriaOf(parsed('Weber "Max Mu" -Müller'));
    expect(criteria).toMatchObject({
      words: ["Weber"],
      phrases: ["Max Mu"],
      excluded: ["Müller"],
      sort: BY_NAME,
    });
    expect(criteria !== null && narrowsMembers(criteria)).toBe(true);
  });

  it("maps status values, keiner as none", () => {
    expect(memberCriteriaOf(parsed("status:Fux"))?.statuses).toEqual({
      names: ["Fux"],
      none: false,
      negated: false,
    });
    expect(
      memberCriteriaOf(parsed('status:Fux status:"Alter Herr"'))?.statuses,
    ).toEqual({ names: ["Fux", "Alter Herr"], none: false, negated: false });
    expect(memberCriteriaOf(parsed("status:keiner"))?.statuses).toEqual({
      names: [],
      none: true,
      negated: false,
    });
  });

  it("negates an excluded status", () => {
    expect(memberCriteriaOf(parsed("-status:Fux"))?.statuses).toEqual({
      names: ["Fux"],
      none: false,
      negated: true,
    });
    expect(
      memberCriteriaOf(parsed("-status:Fux -status:keiner"))?.statuses,
    ).toEqual({ names: ["Fux"], none: true, negated: true });
  });

  it("takes an excluded status from the included ones", () => {
    expect(
      memberCriteriaOf(parsed("status:Fux status:Bursch -status:fux"))
        ?.statuses,
    ).toEqual({ names: ["Bursch"], none: false, negated: false });
  });

  it("finds no one when no status remains", () => {
    expect(memberCriteriaOf(parsed("status:Fux -status:Fux"))).toBeNull();
  });

  it("sends the sort of the query", () => {
    expect(memberCriteriaOf(parsed("sort:status"))?.sort).toEqual({
      field: "status",
      direction: "asc",
    });
    expect(memberCriteriaOf(parsed("sort:name-ab"))?.sort).toEqual({
      field: "name",
      direction: "desc",
    });
  });

  it("leaves out parts the view does not allow", () => {
    expect(memberCriteriaOf(parsed("Weber semester:WS24"))).toMatchObject({
      words: ["Weber"],
      statuses: ALL,
    });
  });
});

describe("statusChoiceOf", () => {
  it("reads the menu's choice from the query", () => {
    expect(statusChoiceOf(parsed("Weber"), STATUSES)).toEqual({
      kind: "all",
    });
    expect(statusChoiceOf(parsed("status:keiner"), STATUSES)).toEqual({
      kind: "some",
      ids: ["none"],
    });
    expect(statusChoiceOf(parsed('status:"alter herr"'), STATUSES)).toEqual({
      kind: "some",
      ids: ["s-2"],
    });
  });

  it("reads several statuses of one filter", () => {
    expect(
      statusChoiceOf(parsed("status:Fux status:Bursch"), STATUSES),
    ).toEqual({ kind: "some", ids: ["s-1", "s-3"] });
    expect(
      statusChoiceOf(parsed(withStatusChoice("", SOME)), STATUSES),
    ).toEqual({ kind: "some", ids: ["s-3", "s-2", "none"] });
  });

  it("shows custom for what the menu cannot show", () => {
    for (const text of [
      "-status:Fux",
      "status:Fux -status:Bursch",
      "status:Senior",
    ]) {
      expect(statusChoiceOf(parsed(text), STATUSES)).toEqual({
        kind: "custom",
      });
    }
  });
});

describe("withStatusChoice", () => {
  it("writes the menu's choice into the query", () => {
    expect(withStatusChoice("Weber", one("Fux"))).toBe("Weber status:Fux");
    expect(withStatusChoice("Weber status:Fux", one("Alter Herr"))).toBe(
      'Weber status:"Alter Herr"',
    );
    expect(
      withStatusChoice("Weber", { kind: "some", names: [], none: true }),
    ).toBe("Weber status:keiner");
    expect(withStatusChoice("Weber -status:Fux", { kind: "all" })).toBe(
      "Weber",
    );
  });

  it("round-trips with statusChoiceOf", () => {
    const text = withStatusChoice("", one("Bursch"));
    expect(statusChoiceOf(parsed(text), STATUSES)).toEqual({
      kind: "some",
      ids: ["s-3"],
    });
  });
});

describe("sort choice", () => {
  it("reads the sort menu from the query", () => {
    expect(sortChoiceOf(parsed("Weber"))).toBe("name");
    expect(sortChoiceOf(parsed("sort:name"))).toBe("name");
    expect(sortChoiceOf(parsed("sort:status"))).toBe("status");
    expect(sortChoiceOf(parsed("sort:name-ab"))).toBe("custom");
  });

  it("writes the sort chosen, also the default", () => {
    expect(withSortChoice("Weber", "status")).toBe("Weber sort:status");
    expect(withSortChoice("Weber sort:status", "name")).toBe("Weber sort:name");
  });

  it("resets status and sort, keeping the words", () => {
    expect(withoutFilters("Weber status:Fux sort:status Max")).toBe(
      "Weber Max",
    );
  });
});
