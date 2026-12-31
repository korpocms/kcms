import { describe, expect, it } from "vitest";
import type { ListDetailsEntry } from "../../domain/public-api/distribution-lists-facade";
import {
  EMPTY_SETTINGS_FORM,
  freePositions,
  hasSettingsProblems,
  inputWithRules,
  inputWithSettings,
  NO_SETTINGS_PROBLEMS,
  positionRowsOf,
  settingsFormOf,
  settingsProblems,
  withPositionRow,
} from "./list-form";

const details: ListDetailsEntry = {
  list: {
    id: "l-1",
    name: "Aktivenpost",
    description: null,
    hidden: true,
    memberCount: 3,
  },
  statusRules: [
    { statusId: "s-fux", name: "Fux", rule: "always" },
    { statusId: "s-ah", name: "Alter Herr", rule: "opt_in" },
  ],
  positionRules: [{ positionId: "p-fm", name: "Fuchsmajor", rule: "opt_out" }],
  positions: [
    { id: "p-x", name: "Senior" },
    { id: "p-fm", name: "Fuchsmajor" },
  ],
  members: [],
  candidates: [],
};

describe("settingsProblems", () => {
  it("accepts a name with an optional description", () => {
    const problems = settingsProblems({ ...EMPTY_SETTINGS_FORM, name: "Post" });
    expect(problems).toEqual(NO_SETTINGS_PROBLEMS);
    expect(hasSettingsProblems(problems)).toBe(false);
  });

  it("names a blank name and texts the server would refuse", () => {
    expect(settingsProblems({ ...EMPTY_SETTINGS_FORM, name: "  " }).name).toBe(
      "missing",
    );
    const long = settingsProblems({
      name: "ä".repeat(101),
      description: "ä".repeat(201),
      hidden: false,
    });
    expect(long).toEqual({ name: "long", description: "long" });
    expect(hasSettingsProblems(long)).toBe(true);
    expect(
      settingsProblems({
        name: ` ${"ä".repeat(100)} `,
        description: "ä".repeat(200),
        hidden: false,
      }),
    ).toEqual(NO_SETTINGS_PROBLEMS);
  });
});

describe("the Verteiler to save", () => {
  it("starts without rules, so every status has Nie", () => {
    expect(
      inputWithSettings(
        { name: " Post ", description: " ", hidden: false },
        null,
      ),
    ).toEqual({
      name: "Post",
      description: null,
      hidden: false,
      statusRules: [],
      positionRules: [],
    });
  });

  it("keeps the rules when the settings change", () => {
    const form = { ...settingsFormOf(details.list), name: "Post" };
    expect(form).toEqual({ name: "Post", description: "", hidden: true });
    expect(inputWithSettings(form, details)).toEqual({
      name: "Post",
      description: null,
      hidden: true,
      statusRules: details.statusRules,
      positionRules: details.positionRules,
    });
  });

  it("keeps the settings when the rules change", () => {
    const rules = [
      { statusId: "s-fux", name: "Fux", rule: "never" as const },
      { statusId: "s-ah", name: "Alter Herr", rule: "opt_out" as const },
    ];
    const positionRules = [
      { key: "p-fm", positionId: "p-fm", rule: "by_hand" as const },
    ];
    expect(inputWithRules(rules, positionRules, details)).toEqual({
      name: "Aktivenpost",
      description: null,
      hidden: true,
      statusRules: rules,
      positionRules,
    });
  });
});

describe("the rules for positions in the editor", () => {
  const rows = positionRowsOf(details);

  it("start with the positions that have one", () => {
    expect(rows).toEqual([
      { key: "p-fm", positionId: "p-fm", rule: "opt_out" },
    ]);
    expect(freePositions(rows, details.positions)).toEqual([
      { id: "p-x", name: "Senior" },
    ]);
  });

  it("get Immer for the first free position until none is left", () => {
    const more = withPositionRow(rows, details.positions, "added-0");
    expect(more).toEqual([
      ...rows,
      { key: "added-0", positionId: "p-x", rule: "always" },
    ]);
    expect(withPositionRow(more, details.positions, "added-1")).toBe(more);
  });
});
