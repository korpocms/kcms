import { describe, expect, it } from "vitest";
import type { ListDetailsEntry } from "../../domain/public-api/distribution-lists-facade";
import {
  EMPTY_SETTINGS_FORM,
  hasSettingsProblems,
  inputWithRules,
  inputWithSettings,
  NO_SETTINGS_PROBLEMS,
  settingsFormOf,
  settingsProblems,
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
    });
  });

  it("keeps the settings when the rules change", () => {
    const rules = [
      { statusId: "s-fux", name: "Fux", rule: "never" as const },
      { statusId: "s-ah", name: "Alter Herr", rule: "opt_out" as const },
    ];
    expect(inputWithRules(rules, details)).toEqual({
      name: "Aktivenpost",
      description: null,
      hidden: true,
      statusRules: rules,
    });
  });
});
