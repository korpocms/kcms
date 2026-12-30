import { describe, expect, it } from "vitest";
import type { OrganizationSummaryEntry } from "../../domain/public-api/organizations-facade";
import {
  CURRENT_STATUSES,
  fieldOptions,
  manageList,
  NO_VALUE,
  optionOf,
  valuesInUse,
} from "./manage-list";

function organization(
  name: string,
  city: string,
  changes: Partial<OrganizationSummaryEntry> = {},
): OrganizationSummaryEntry {
  return {
    id: `${name}-${city}`,
    slug: name.toLowerCase(),
    type: null,
    name,
    abbreviation: null,
    city,
    umbrella: null,
    umbrellaNumber: null,
    status: "active",
    colours: null,
    ...changes,
  };
}

const REGISTER = [
  organization("Rheno-Palatia", "Bonn", { type: "AV", umbrella: "KV" }),
  organization("Askania-Burgundia", "Bonn", {
    type: "KStV",
    umbrella: "KV",
    abbreviation: "Ask-Bg",
  }),
  organization("Ökonomia", "Köln", { status: "dissolved" }),
  organization("Alsatia", "Münster", { type: "KStV", status: "suspended" }),
];

const everything = {
  types: [...fieldOptions(REGISTER, (o) => o.type).map((o) => o.id)],
  umbrellas: [...fieldOptions(REGISTER, (o) => o.umbrella).map((o) => o.id)],
  statuses: ["active", "suspended", "dissolved", "merged"],
};

const names = (list: readonly OrganizationSummaryEntry[]) =>
  list.map((entry) => entry.name);

describe("manageList", () => {
  it("lists the current organizations by name, as German readers sort", () => {
    expect(
      names(
        manageList(REGISTER, "", { ...everything, statuses: CURRENT_STATUSES }),
      ),
    ).toEqual(["Alsatia", "Askania-Burgundia", "Rheno-Palatia"]);
    expect(names(manageList(REGISTER, "", everything))).toEqual([
      "Alsatia",
      "Askania-Burgundia",
      "Ökonomia",
      "Rheno-Palatia",
    ]);
  });

  it("finds every word in the name, Kürzel, type, or city, ignoring case", () => {
    expect(names(manageList(REGISTER, "ask-bg", everything))).toEqual([
      "Askania-Burgundia",
    ]);
    expect(names(manageList(REGISTER, "kstv bonn", everything))).toEqual([
      "Askania-Burgundia",
    ]);
    expect(names(manageList(REGISTER, "KÖLN", everything))).toEqual([
      "Ökonomia",
    ]);
  });

  it("filters by type and Dachverband, with an option for none", () => {
    expect(
      names(manageList(REGISTER, "", { ...everything, types: [NO_VALUE] })),
    ).toEqual(["Ökonomia"]);
    expect(
      names(
        manageList(REGISTER, "", {
          ...everything,
          umbrellas: [optionOf("KV")],
        }),
      ),
    ).toEqual(["Askania-Burgundia", "Rheno-Palatia"]);
  });
});

describe("fieldOptions", () => {
  it("offers every value in use, sorted, then none", () => {
    expect(fieldOptions(REGISTER, (o) => o.type)).toEqual([
      { id: "named:AV", kind: "named", label: "AV" },
      { id: "named:KStV", kind: "named", label: "KStV" },
      { id: NO_VALUE, kind: "none" },
    ]);
    expect(valuesInUse(REGISTER, (o) => o.umbrella)).toEqual(["KV"]);
  });
});
