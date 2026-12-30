import { describe, expect, it } from "vitest";
import type {
  OrganizationEntry,
  OrganizationSummaryEntry,
} from "../../domain/public-api/organizations-facade";
import {
  duplicateOf,
  EMPTY_FORM,
  formOf,
  formProblems,
  hasProblems,
  inputOf,
  NO_PROBLEMS,
} from "./organization-form";

const SUMMARY: OrganizationSummaryEntry = {
  id: "o-1",
  slug: "kstv-askania-burgundia-bonn",
  type: "KStV",
  name: "Askania-Burgundia",
  abbreviation: null,
  city: "Bonn",
  umbrella: null,
  umbrellaNumber: null,
  status: "active",
  colours: null,
};

describe("formProblems", () => {
  it("asks for a name and a city", () => {
    const problems = formProblems({ ...EMPTY_FORM, name: "  " });
    expect(problems.name).toBe("missing");
    expect(problems.city).toBe("missing");
    expect(hasProblems(problems)).toBe(true);
  });

  it("needs the year of a founding date with a day or month", () => {
    const form = { ...EMPTY_FORM, name: "A", city: "B" };
    expect(formProblems({ ...form, foundedMonth: "5" }).founded).toBe(
      "year-missing",
    );
    expect(formProblems({ ...form, foundedYear: "18x4" }).founded).toBe(
      "invalid",
    );
    expect(formProblems({ ...form, foundedYear: "1844" })).toEqual(NO_PROBLEMS);
  });
});

describe("inputOf", () => {
  it("sends blank texts as missing, the date as numbers, and keeps the colours", () => {
    const colours = {
      stripeIds: ["c-1"],
      groundId: null,
      percussionTopId: null,
      percussionBottomId: null,
    };
    const input = inputOf(
      {
        ...EMPTY_FORM,
        name: "Askania",
        city: "Bonn",
        type: " ",
        foundedYear: "1844",
        foundedMonth: "11",
        mergedIntoId: "o-2",
      },
      colours,
    );
    expect(input.type).toBeNull();
    expect(input.founded).toEqual({ year: 1844, month: 11, day: null });
    expect(input.colours).toBe(colours);
    expect(input.mergedIntoId).toBeNull();
    expect(
      inputOf({ ...EMPTY_FORM, status: "merged", mergedIntoId: "o-2" }, null)
        .mergedIntoId,
    ).toBe("o-2");
  });

  it("gives back what formOf read", () => {
    const organization: OrganizationEntry = {
      ...SUMMARY,
      contact: {
        addressExtra: null,
        street: "Weg 1",
        postalCode: "53111",
        locality: "Bonn",
        phone: null,
        email: null,
      },
      website: "https://askania.example",
      founded: { year: 1844, month: null, day: null },
      motto: "Fest",
      colourVerse: null,
      anthem: null,
      foxVerse: null,
      mother: null,
      mergedInto: null,
      daughters: [],
      mergedFrom: [],
    };
    const input = inputOf(formOf(organization), null);
    expect(input.contact.street).toBe("Weg 1");
    expect(input.founded).toEqual({ year: 1844, month: null, day: null });
    expect(input.motto).toBe("Fest");
    expect(input.website).toBe("https://askania.example");
  });
});

describe("duplicateOf", () => {
  it("finds an organization of the same name and city, ignoring case", () => {
    expect(
      duplicateOf([SUMMARY], {
        ...EMPTY_FORM,
        name: "askania-burgundia ",
        city: "BONN",
      }),
    ).toBe(SUMMARY);
    expect(
      duplicateOf([SUMMARY], {
        ...EMPTY_FORM,
        name: "Askania-Burgundia",
        city: "Köln",
      }),
    ).toBeUndefined();
  });
});
