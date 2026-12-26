import { describe, expect, it } from "vitest";
import type {
  FoundMember,
  PersonDirectory,
} from "../../domain/public-api/members-facade";
import { directoryMatches } from "./directory-matches";
import { directoryGroups } from "./use-directory-view-model";

const DAY = "2026-12-23";

type Person = PersonDirectory["people"][number];

function person(
  id: string,
  firstName: string,
  lastName: string,
  statusId: string,
  dates: { leftAt?: string; diedAt?: string } = {},
): Person {
  return {
    id,
    firstName,
    lastName,
    statusId,
    joinedOn: "2020-10-01",
    leftAt: dates.leftAt ?? null,
    diedAt: dates.diedAt ?? null,
    nickname: id === "anna" ? "Bergziege" : null,
    hasPhoto: false,
    nextBirthday: null,
  };
}

const DIRECTORY: PersonDirectory = {
  people: [
    person("anna", "Anna", "Berg", "bursch"),
    person("jonas", "Jonas", "Klein", "fux"),
    person("karl", "Karl", "Vogel", "bursch", { leftAt: "2022-04-01" }),
    person("hermann", "Hermann", "Vogel", "ah", { diedAt: "2024-03-12" }),
    // Leaves only next year, so still a current member.
    person("paul", "Paul", "Weber", "fux", { leftAt: "2027-03-01" }),
  ],
  statuses: [
    { id: "fux", displayName: "Fux", sortOrder: 1 },
    { id: "bursch", displayName: "Bursch", sortOrder: 2 },
    { id: "ah", displayName: "Alter Herr", sortOrder: 3 },
  ],
  includesFormer: true,
};

function hit(id: string, guessed = false): FoundMember {
  const found = DIRECTORY.people.find((candidate) => candidate.id === id);
  return {
    id,
    firstName: found?.firstName ?? "",
    lastName: found?.lastName ?? "",
    nickname: found?.nickname ?? null,
    statusId: found?.statusId ?? null,
    leftAt: found?.leftAt ?? null,
    diedAt: found?.diedAt ?? null,
    highlights: [[0, 2]],
    nicknameHighlights: [],
    guessed,
  };
}

const MEMBERS = { scopes: ["members"] } as const;

function shownIds(matches: ReturnType<typeof directoryMatches>): string[] {
  return matches.kind === "found" ? [...matches.byId.keys()] : [];
}

describe("directoryMatches", () => {
  it("shows everyone of the scope while the query searches for nothing", () => {
    expect(directoryMatches(DIRECTORY, null, MEMBERS, DAY)).toEqual({
      kind: "all",
    });
  });

  it("shows only current hits when a current person matches", () => {
    const matches = directoryMatches(
      DIRECTORY,
      [hit("anna"), hit("karl"), hit("hermann")],
      MEMBERS,
      DAY,
    );

    expect(shownIds(matches)).toEqual(["anna"]);
    expect(matches).toMatchObject({ widened: false, hasGuesses: false });
  });

  it("counts someone who leaves after the day as current", () => {
    const matches = directoryMatches(
      DIRECTORY,
      [hit("paul"), hit("karl")],
      MEMBERS,
      DAY,
    );

    expect(shownIds(matches)).toEqual(["paul"]);
  });

  it("widens to those who left or died when no current person matches", () => {
    const matches = directoryMatches(
      DIRECTORY,
      [hit("hermann"), hit("karl")],
      MEMBERS,
      DAY,
    );

    expect(shownIds(matches)).toEqual(["karl", "hermann"]);
    expect(matches).toMatchObject({ widened: true });
  });

  it("does not widen when nobody matches at all", () => {
    expect(directoryMatches(DIRECTORY, [], MEMBERS, DAY)).toMatchObject({
      kind: "found",
      widened: false,
    });
  });

  it("only filters with another scope", () => {
    const all = directoryMatches(
      DIRECTORY,
      [hit("anna"), hit("karl")],
      { scopes: ["members", "left", "died"] },
      DAY,
    );
    const died = directoryMatches(
      DIRECTORY,
      [hit("anna"), hit("karl")],
      { scopes: ["died"] },
      DAY,
    );

    expect(shownIds(all)).toEqual(["anna", "karl"]);
    expect(all).toMatchObject({ widened: false });
    expect(shownIds(died)).toEqual([]);
    expect(died).toMatchObject({ widened: false });
  });

  it("says when a shown hit is only a guess", () => {
    expect(
      directoryMatches(
        DIRECTORY,
        [hit("anna", true), hit("karl")],
        MEMBERS,
        DAY,
      ),
    ).toMatchObject({ hasGuesses: true });
    // A guess the page does not show does not count.
    expect(
      directoryMatches(
        DIRECTORY,
        [hit("anna"), hit("karl", true)],
        MEMBERS,
        DAY,
      ),
    ).toMatchObject({ hasGuesses: false });
  });

  it("shows the hits of a status filter, widened like any other", () => {
    // status:Alter Herr finds only Hermann, who died.
    const matches = directoryMatches(DIRECTORY, [hit("hermann")], MEMBERS, DAY);

    expect(shownIds(matches)).toEqual(["hermann"]);
    expect(matches).toMatchObject({ widened: true });
  });

  it("leaves out hits the directory does not hold", () => {
    expect(
      shownIds(
        directoryMatches(DIRECTORY, [hit("anna"), hit("nobody")], MEMBERS, DAY),
      ),
    ).toEqual(["anna"]);
  });
});

describe("directoryGroups", () => {
  const FILTER = {
    scopes: ["members"],
    grouping: "status",
    sort: "lastName",
    isSortSet: false,
  } as const;

  it("shows the matched people with what matched", () => {
    const anna: FoundMember = {
      ...hit("anna", true),
      highlights: [[5, 9]],
      nicknameHighlights: [[0, 4]],
    };
    const groups = directoryGroups(
      DIRECTORY,
      FILTER,
      DAY,
      new Map(),
      new Map(),
      directoryMatches(DIRECTORY, [anna], FILTER, DAY),
      null,
    );

    expect(groups.map((group) => group.id)).toEqual(["bursch"]);
    expect(groups[0]?.people.map((entry) => entry.match)).toEqual([
      { kind: "found", name: [[5, 9]], nickname: [[0, 4]], isGuess: true },
    ]);
  });

  it("groups a widened search by left before died", () => {
    const groups = directoryGroups(
      DIRECTORY,
      FILTER,
      DAY,
      new Map(),
      new Map(),
      directoryMatches(DIRECTORY, [hit("hermann"), hit("karl")], FILTER, DAY),
      null,
    );

    expect(groups.map((group) => group.heading)).toEqual([
      { kind: "former", former: "left" },
      { kind: "former", former: "died" },
    ]);
  });

  it("shows everyone of the scope without matches while not searching", () => {
    const groups = directoryGroups(
      DIRECTORY,
      FILTER,
      DAY,
      new Map(),
      new Map(),
      { kind: "all" },
      null,
    );

    expect(
      groups.flatMap((group) => group.people.map((entry) => entry.id)),
    ).toEqual(["jonas", "paul", "anna"]);
    expect(groups[0]?.people[0]?.match).toEqual({ kind: "none" });
  });

  it("marks the signed-in member", () => {
    const groups = directoryGroups(
      DIRECTORY,
      FILTER,
      DAY,
      new Map(),
      new Map(),
      { kind: "all" },
      "paul",
    );

    expect(
      groups.flatMap((group) => group.people.map((entry) => entry.mark.kind)),
    ).toEqual(["none", "own", "none"]);
  });
});
