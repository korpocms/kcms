import { describe, expect, it } from "vitest";
import {
  parseQuery,
  viewScope,
} from "../../../../core/search-query/public-api/search-query";
import {
  memberCriteriaOf,
  narrowsMembers,
  withoutFilters,
} from "./member-search";

const parsed = (text: string) =>
  parseQuery(text, {
    scope: viewScope("members"),
    timeZone: "Europe/Berlin",
    today: "2026-12-23",
  });

const ALL = { names: [], none: false, negated: false };
const BY_NAME = { field: "name", direction: "asc" };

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

describe("withoutFilters", () => {
  it("resets status and sort, keeping the words", () => {
    expect(withoutFilters("Weber status:Fux sort:status Max")).toBe(
      "Weber Max",
    );
  });
});
