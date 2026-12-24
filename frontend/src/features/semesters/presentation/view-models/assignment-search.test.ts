import { describe, expect, it } from "vitest";
import {
  parseQuery,
  viewScope,
} from "../../../../core/search-query/public-api/search-query";
import {
  assignmentCriteriaOf,
  assignmentSortOf,
  chargenRowOf,
  dischargedChoiceOf,
  narrowsAssignments,
  typeChoiceOf,
  withAssignmentSort,
  withDischargedChoice,
  withTypeChoice,
  withoutFilters,
} from "./assignment-search";

const parsed = (text: string) =>
  parseQuery(text, {
    scope: viewScope("assignments"),
    timeZone: "Europe/Berlin",
    today: "2026-12-23",
  });

const NEWEST = { field: "semester", direction: "desc" };

describe("assignmentCriteriaOf", () => {
  it("asks for every Charge and Amt newest semester first for an empty query", () => {
    const criteria = assignmentCriteriaOf(parsed(""));
    expect(criteria).toEqual({
      words: [],
      phrases: [],
      excluded: [],
      members: [],
      semesters: [],
      positions: [],
      kinds: ["charge", "office"],
      discharged: null,
      starts: [],
      sort: NEWEST,
    });
    expect(criteria !== null && narrowsAssignments(criteria)).toBe(false);
  });

  it("sends words and the name filters", () => {
    const criteria = assignmentCriteriaOf(
      parsed('Senior mitglied:Weber -semester:"WS 2024/25" position:x'),
    );
    expect(criteria).toMatchObject({
      words: ["Senior"],
      members: [{ values: ["Weber"], negated: false }],
      semesters: [{ values: ["WS 2024/25"], negated: true }],
      positions: [{ values: ["x"], negated: false }],
      kinds: ["charge", "office"],
    });
    expect(criteria !== null && narrowsAssignments(criteria)).toBe(true);
  });

  it("sends charge: and amt: as positions of their kind", () => {
    expect(assignmentCriteriaOf(parsed("charge:x"))).toMatchObject({
      positions: [{ values: ["x"], negated: false }],
      kinds: ["charge"],
    });
    expect(assignmentCriteriaOf(parsed("amt:Kassenwart"))).toMatchObject({
      positions: [{ values: ["Kassenwart"], negated: false }],
      kinds: ["office"],
    });
  });

  it("narrows the kinds by typ:", () => {
    expect(assignmentCriteriaOf(parsed("typ:amt"))?.kinds).toEqual(["office"]);
    expect(assignmentCriteriaOf(parsed("-typ:amt"))?.kinds).toEqual(["charge"]);
  });

  it("maps dechargiert: to a yes, a no, or any", () => {
    const discharged = (text: string) =>
      assignmentCriteriaOf(parsed(text))?.discharged;
    expect(discharged("dechargiert:ja")).toBe(true);
    expect(discharged("dechargiert:nein")).toBe(false);
    expect(discharged("-dechargiert:ja")).toBe(false);
    expect(discharged("dechargiert:ja dechargiert:nein")).toBeNull();
    expect(assignmentCriteriaOf(parsed("dechargiert:ja"))?.kinds).toEqual([
      "charge",
    ]);
  });

  it("finds nothing when no answer remains", () => {
    expect(assignmentCriteriaOf(parsed("dechargiert:ja -dechargiert:ja"))).toBe(
      null,
    );
  });

  it("sends the start of the semester", () => {
    expect(assignmentCriteriaOf(parsed("in:2025"))?.starts).toEqual([
      { from: "2025-01-01", to: "2025-12-31" },
    ]);
  });

  it("sends the sort of the query", () => {
    expect(assignmentCriteriaOf(parsed("sort:mitglied"))?.sort).toEqual({
      field: "member",
      direction: "asc",
    });
  });
});

describe("the type menu", () => {
  it("reads the type from typ:", () => {
    expect(typeChoiceOf(parsed(""))).toBe("both");
    expect(typeChoiceOf(parsed("typ:position"))).toBe("both");
    expect(typeChoiceOf(parsed("typ:charge"))).toBe("charge");
    expect(typeChoiceOf(parsed("type:office"))).toBe("office");
    expect(typeChoiceOf(parsed("typ:Amt"))).toBe("office");
    expect(typeChoiceOf(parsed("-typ:amt"))).toBe("custom");
  });

  it("writes typ: and leaves both out", () => {
    expect(withTypeChoice("Senior", "charge")).toBe("Senior typ:charge");
    expect(withTypeChoice("Senior typ:charge", "both")).toBe("Senior");
  });

  it("removes dechargiert: for Ämter", () => {
    expect(withTypeChoice("dechargiert:ja Senior", "office")).toBe(
      "Senior typ:amt",
    );
  });
});

describe("the discharged menu", () => {
  it("reads the answer from dechargiert:", () => {
    expect(dischargedChoiceOf(parsed(""))).toBe("any");
    expect(dischargedChoiceOf(parsed("dechargiert:ja"))).toBe("yes");
    expect(dischargedChoiceOf(parsed("discharged:no"))).toBe("no");
    expect(dischargedChoiceOf(parsed("-dechargiert:ja"))).toBe("custom");
  });

  it("writes dechargiert: and leaves any out", () => {
    expect(withDischargedChoice(parsed("Senior"), "no")).toBe(
      "Senior dechargiert:nein",
    );
    expect(withDischargedChoice(parsed("Senior dechargiert:nein"), "any")).toBe(
      "Senior",
    );
  });

  it("replaces typ:amt, since only Chargen are discharged", () => {
    expect(withDischargedChoice(parsed("typ:amt Senior"), "yes")).toBe(
      "Senior dechargiert:ja",
    );
  });
});

describe("the column sort", () => {
  it("reads the sort of the query, newest semester first without one", () => {
    expect(assignmentSortOf(parsed(""))).toEqual(NEWEST);
    expect(assignmentSortOf(parsed("sort:position-ab"))).toEqual({
      field: "position",
      direction: "desc",
    });
  });

  it("writes the sort and leaves the default out", () => {
    expect(
      withAssignmentSort("Senior", { field: "member", direction: "asc" }),
    ).toBe("Senior sort:mitglied");
    expect(
      withAssignmentSort("Senior sort:mitglied", {
        field: "semester",
        direction: "desc",
      }),
    ).toBe("Senior");
  });
});

describe("withoutFilters", () => {
  it("removes typ: and dechargiert:, keeping the rest", () => {
    expect(
      withoutFilters("typ:charge Senior dechargiert:ja sort:mitglied"),
    ).toBe("Senior sort:mitglied");
  });
});

describe("chargenRowOf", () => {
  const assignment = {
    semesterId: "sem-1",
    semesterName: "SS 2026",
    startsOn: "2026-04-01",
    positionId: "p-4",
    positionName: "Kassenwart",
    abbreviation: null,
    isCharge: false,
    memberId: "m-1",
    memberName: "Max Muster",
    isDischarged: false,
    guessed: false,
    highlights: {
      positionName: [[0, 10] as const],
      semesterName: [],
      memberName: [],
    },
  };

  it("shows a match in the match look", () => {
    expect(chargenRowOf(assignment)).toEqual({
      id: "sem-1|p-4|m-1",
      look: "match",
      semester: { name: "SS 2026", highlights: [] },
      position: {
        name: "Kassenwart",
        abbreviation: { kind: "none" },
        highlights: [[0, 10]],
      },
      member: { kind: "known", id: "m-1", name: "Max Muster", highlights: [] },
      discharged: "office",
    });
  });

  it("shows a guess in the guess look", () => {
    expect(chargenRowOf({ ...assignment, guessed: true }).look).toBe("guess");
  });

  it("shows a member who is gone as unknown", () => {
    expect(chargenRowOf({ ...assignment, memberName: "" }).member).toEqual({
      kind: "unknown",
    });
  });
});
