import { sortSectionOf } from "../../../../core/search-query/public-api/query-search";
import { describe, expect, it, vi } from "vitest";
import {
  choiceOf,
  sectionOf,
} from "../../../../core/search-query/public-api/query-search";
import {
  parseQuery,
  viewScope,
} from "../../../../core/search-query/public-api/search-query";
import {
  fileCriteriaOf,
  FORMAT_FILTER,
  folderValueOf,
  foundMatchOf,
  guessesOf,
  isFileSearch,
  locationOf,
  sortOptionsOf,
  tableSortOf,
  withTableSort,
  withoutFilters,
} from "./file-search";

const parsed = (text: string, folder?: string) =>
  parseQuery(text, {
    scope: viewScope("files", folder),
    timeZone: "Europe/Berlin",
    today: "2026-12-23",
  });

const NOTHING = {
  words: [],
  phrases: [],
  excluded: [],
  folders: [],
  uploadedBy: [],
  changedBy: [],
  formats: [],
  uploaded: [],
  changed: [],
  sort: { field: "name", direction: "asc" },
};

describe("folderValueOf", () => {
  it("joins the path from the Ablage down to the folder", () => {
    expect(
      folderValueOf([{ name: "Vorstand" }, { name: "Protokolle" }], "2025"),
    ).toBe("Vorstand/Protokolle/2025");
  });

  it("is the name alone for an Ablage", () => {
    expect(folderValueOf([], "Vorstand")).toBe("Vorstand");
  });
});

describe("isFileSearch", () => {
  it("lists the folder for an empty query", () => {
    expect(isFileSearch(parsed("", "Vorstand"))).toBe(false);
  });

  it("lists the folder for a query of only sort:", () => {
    expect(isFileSearch(parsed("sort:größe", "Vorstand"))).toBe(false);
  });

  it("searches for a word", () => {
    expect(isFileSearch(parsed("Protokoll"))).toBe(true);
  });

  it("searches for a filter", () => {
    expect(isFileSearch(parsed("format:pdf sort:name"))).toBe(true);
  });
});

describe("fileCriteriaOf", () => {
  it("asks for everything by name for an empty query", () => {
    expect(fileCriteriaOf(parsed(""))).toEqual(NOTHING);
  });

  it("limits the search to the open folder", () => {
    expect(fileCriteriaOf(parsed("Protokoll", "Vorstand/Protokolle"))).toEqual({
      ...NOTHING,
      words: ["Protokoll"],
      folders: [{ values: ["Vorstand/Protokolle"], negated: false }],
    });
  });

  it("sends phrases and excluded words", () => {
    const criteria = fileCriteriaOf(parsed('"Konvent Protokoll" -Entwurf'));
    expect(criteria.phrases).toEqual(["Konvent Protokoll"]);
    expect(criteria.excluded).toEqual(["Entwurf"]);
  });

  it("sends people with negation", () => {
    const criteria = fileCriteriaOf(parsed("von:Weber -geändert-von:Schmidt"));
    expect(criteria.uploadedBy).toEqual([
      { values: ["Weber"], negated: false },
    ]);
    expect(criteria.changedBy).toEqual([
      { values: ["Schmidt"], negated: true },
    ]);
  });

  it("sends the extensions of a format group", () => {
    const [formats] = fileCriteriaOf(parsed("format:tabelle")).formats;
    expect(formats?.negated).toBe(false);
    expect(formats?.values).toContain("xlsx");
    expect(formats?.values).toContain("csv");
  });

  it("sends an excluded format", () => {
    expect(fileCriteriaOf(parsed("-format:pdf")).formats).toEqual([
      { values: ["pdf"], negated: true },
    ]);
  });

  it("compares the upload for plain dates", () => {
    const criteria = fileCriteriaOf(parsed("ab:2025"));
    expect(criteria.uploaded).toEqual([{ from: "2025-01-01" }]);
    expect(criteria.changed).toEqual([]);
  });

  it("compares the last change for change dates", () => {
    const criteria = fileCriteriaOf(parsed("geändert-in:2025"));
    expect(criteria.changed).toEqual([
      { from: "2025-01-01", to: "2025-12-31" },
    ]);
    expect(criteria.uploaded).toEqual([]);
  });

  it("sends the natural direction of a sort without one", () => {
    expect(fileCriteriaOf(parsed("x sort:größe")).sort).toEqual({
      field: "size",
      direction: "desc",
    });
    expect(fileCriteriaOf(parsed("x sort:geändert")).sort).toEqual({
      field: "changed",
      direction: "desc",
    });
    expect(fileCriteriaOf(parsed("x sort:geändert-von")).sort).toEqual({
      field: "changedBy",
      direction: "asc",
    });
  });

  it("sends a typed direction", () => {
    expect(fileCriteriaOf(parsed("x sort:hochgeladen-auf")).sort).toEqual({
      field: "uploaded",
      direction: "asc",
    });
  });

  it("keeps sorting by name with words, never by relevance", () => {
    expect(fileCriteriaOf(parsed("Protokoll")).sort).toEqual({
      field: "name",
      direction: "asc",
    });
  });
});

describe("tableSortOf", () => {
  it("sorts by name without sort:", () => {
    expect(tableSortOf(parsed(""))).toEqual({
      column: "name",
      direction: "ascending",
    });
  });

  it("reads the column and direction of sort:", () => {
    expect(tableSortOf(parsed("sort:geändert"))).toEqual({
      column: "updatedAt",
      direction: "descending",
    });
    expect(tableSortOf(parsed("sort:größe-auf"))).toEqual({
      column: "size",
      direction: "ascending",
    });
  });

  it("has no column for sort:von", () => {
    expect(tableSortOf(parsed("sort:von"))).toBeNull();
  });
});

describe("withTableSort", () => {
  it("writes the default too, since the user chose it", () => {
    expect(
      withTableSort("Protokoll sort:größe", {
        column: "name",
        direction: "ascending",
      }),
    ).toBe("Protokoll sort:name");
  });

  it("writes the column with its direction", () => {
    const text = withTableSort("", {
      column: "updatedAt",
      direction: "descending",
    });
    expect(tableSortOf(parsed(text))).toEqual({
      column: "updatedAt",
      direction: "descending",
    });
    expect(text.startsWith("sort:geändert")).toBe(true);
  });

  it("writes name Z to A", () => {
    expect(
      tableSortOf(
        parsed(withTableSort("", { column: "name", direction: "descending" })),
      ),
    ).toEqual({ column: "name", direction: "descending" });
  });
});

describe("the sort menu", () => {
  const FIELDS = ["name", "changed", "size", "by"] as const;
  const section = (text: string, write = vi.fn()) =>
    sortSectionOf(parsed(text), sortOptionsOf(FIELDS), write);

  it("is name without sort:, and not set", () => {
    expect(section("Protokoll")).toMatchObject({
      selectedId: "name",
      isSet: false,
    });
  });

  it("is the field in its natural direction", () => {
    expect(section("sort:größe").selectedId).toBe("size");
    expect(section("sort:von").selectedId).toBe("by");
  });

  it("keeps the field for another direction", () => {
    expect(section("sort:name-ab")).toMatchObject({
      selectedId: "name",
      direction: "desc",
    });
  });

  it("is custom for a field the menu does not offer", () => {
    expect(
      sortSectionOf(parsed("sort:größe"), sortOptionsOf(["name"]), vi.fn())
        .selectedId,
    ).toBe("custom");
  });

  it("writes the direction with the chosen field", () => {
    const write = vi.fn();
    section("Protokoll sort:größe", write).onDirection("asc");
    expect(write).toHaveBeenCalledWith("Protokoll sort:größe-auf");
  });

  it("writes the field chosen, also the default, so it reads back", () => {
    const write = vi.fn();
    section("Protokoll sort:größe", write).options[0]?.onSelect();
    expect(write).toHaveBeenCalledWith("Protokoll sort:name");
    expect(section("Protokoll sort:name").isSet).toBe(true);
  });
});

describe("FORMAT_FILTER", () => {
  const choice = (text: string) => choiceOf(parsed(text), FORMAT_FILTER);

  it("chooses nothing without format:", () => {
    expect(choice("Protokoll")).toEqual({ kind: "none" });
  });

  it("reads groups in either language, and pdf", () => {
    expect(choice("format:bild format:spreadsheet")).toEqual({
      kind: "some",
      ids: ["image", "spreadsheet"],
    });
    expect(choice("format:Präsentation format:PDF")).toEqual({
      kind: "some",
      ids: ["presentation", "pdf"],
    });
  });

  it("is custom for what the menu cannot show", () => {
    expect(choice("-format:pdf").kind).toBe("none");
    expect(choice("format:docx").kind).toBe("custom");
  });

  it("writes the German name of a group, which it reads back", () => {
    const write = vi.fn();
    sectionOf(parsed("Protokoll"), FORMAT_FILTER, write).onChange([
      "document",
      "pdf",
    ]);
    expect(write).toHaveBeenCalledWith("Protokoll format:dokument,pdf");
    expect(choice("Protokoll format:dokument,pdf")).toEqual({
      kind: "some",
      ids: ["document", "pdf"],
    });
  });
});

describe("withoutFilters", () => {
  it("removes format: and sort:, keeping the rest", () => {
    expect(withoutFilters("Protokoll format:pdf von:Weber sort:größe")).toBe(
      "Protokoll von:Weber",
    );
  });
});

describe("locationOf", () => {
  const hit = {
    id: "f-1",
    kind: "file" as const,
    name: "Protokoll.pdf",
    mediaType: "application/pdf",
    size: 1,
    updatedAt: "2026-01-01T00:00:00Z",
    updatedBy: "Max",
    directoryId: "d-2",
    highlights: [],
    guessed: false,
  };

  it("joins the folders on the path", () => {
    expect(locationOf({ ...hit, path: ["Vorstand", "Protokolle"] })).toBe(
      "Vorstand / Protokolle",
    );
  });

  it("is null for an Ablage", () => {
    expect(locationOf({ ...hit, kind: "directory", path: [] })).toBeNull();
  });
});

describe("foundMatchOf", () => {
  const hit = {
    id: "f-1",
    kind: "file" as const,
    name: "Haushalt.pdf",
    mediaType: "application/pdf",
    size: 1,
    updatedAt: "2026-01-01T00:00:00Z",
    updatedBy: "Max",
    directoryId: "d-2",
    path: ["Kasse"],
    highlights: [[0, 8] as const],
    guessed: false,
  };

  it("shows a match in the match look", () => {
    expect(foundMatchOf(hit)).toEqual({
      highlights: [[0, 8]],
      isGuess: false,
      location: "Kasse",
      hasFolder: true,
    });
  });

  it("shows a guess in the guess look", () => {
    expect(foundMatchOf({ ...hit, guessed: true }).isGuess).toBe(true);
  });

  it("tells whether some results are guesses", () => {
    expect(guessesOf([hit, hit])).toBe("none");
    expect(guessesOf([hit, { ...hit, guessed: true }])).toBe("some");
    expect(guessesOf([])).toBe("none");
  });

  it("has no location or folder for an Ablage", () => {
    const root = {
      ...hit,
      kind: "directory" as const,
      directoryId: null,
      path: [],
    };
    expect(foundMatchOf(root)).toMatchObject({
      location: undefined,
      hasFolder: false,
    });
  });
});
