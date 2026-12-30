import { describe, expect, it } from "vitest";
import type { OrganizationSummaryEntry } from "../../domain/public-api/organizations-facade";
import type { DirectoryOrganization } from "../views/directory-view";
import { directoryList } from "./directory-list";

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

const toRow = (entry: OrganizationSummaryEntry): DirectoryOrganization => ({
  id: entry.id,
  href: entry.slug,
  name: entry.name,
  type: { kind: "empty" },
  abbreviation: { kind: "empty" },
  umbrella: { kind: "none" },
  status: "active",
  colours: { kind: "none" },
});

const REGISTER = [
  organization("Zollern", "Tübingen", { type: "KStV", abbreviation: "Zo" }),
  organization("Askania", "Berlin", { status: "suspended" }),
  organization("Ährenfeld", "Berlin", { type: "AV" }),
  organization("Arminia", "Aachen", { status: "dissolved" }),
  organization("Borussia", "Österreich", { status: "merged" }),
];

describe("the directory's list", () => {
  it("groups the current organizations by city and name", () => {
    const list = directoryList(REGISTER, "", toRow);
    expect(list).toMatchObject({ kind: "loaded", count: 3 });
    expect(
      list.kind === "loaded" &&
        list.towns.map((town) => [
          town.city,
          town.organizations.map((entry) => entry.name),
        ]),
    ).toEqual([
      ["Berlin", ["Ährenfeld", "Askania"]],
      ["Tübingen", ["Zollern"]],
    ]);
  });

  it("finds every word in the name, Kürzel, type, or city", () => {
    const names = (query: string) => {
      const list = directoryList(REGISTER, query, toRow);
      return list.kind === "loaded"
        ? list.towns.flatMap((town) =>
            town.organizations.map((entry) => entry.name),
          )
        : list.kind;
    };
    expect(names("kstv tüb")).toEqual(["Zollern"]);
    expect(names("ZO")).toEqual(["Zollern"]);
    expect(names("berlin av")).toEqual(["Ährenfeld"]);
    expect(names("Arminia")).toBe("noMatch");
  });

  it("is empty without current organizations", () => {
    expect(directoryList(REGISTER.slice(3), "", toRow)).toEqual({
      kind: "empty",
    });
  });
});
