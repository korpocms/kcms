import { describe, expect, it } from "vitest";
import {
  parseQuery,
  viewScope,
} from "../../../../core/search-query/public-api/search-query";
import {
  fileCriteriaOf,
  folderValueOf,
  formatChoiceOf,
  foundMatchOf,
  guessesOf,
  isFileSearch,
  locationOf,
  replacesFolder,
  sortChoiceOf,
  tableSortOf,
  withFormatChoice,
  withSortChoice,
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

describe("replacesFolder", () => {
  it("keeps the open folder without folder:", () => {
    expect(replacesFolder(parsed("Protokoll", "Vorstand"))).toBe(false);
  });

  it("replaces it with a typed ordner:", () => {
    expect(replacesFolder(parsed("ordner:Kasse", "Vorstand"))).toBe(true);
  });

  it("keeps it with a negated -ordner:", () => {
    expect(replacesFolder(parsed("-ordner:Alt", "Vorstand"))).toBe(false);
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

  it("lets a typed ordner: replace the open folder", () => {
    expect(fileCriteriaOf(parsed("ordner:Kasse", "Vorstand")).folders).toEqual([
      { values: ["Kasse"], negated: false },
    ]);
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
  it("leaves the default out", () => {
    expect(
      withTableSort("Protokoll sort:größe", {
        column: "name",
        direction: "ascending",
      }),
    ).toBe("Protokoll");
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

describe("sortChoiceOf", () => {
  it("is name without sort:", () => {
    expect(sortChoiceOf(parsed("Protokoll"))).toBe("name");
  });

  it("is the field in its natural direction", () => {
    expect(sortChoiceOf(parsed("sort:größe"))).toBe("size");
    expect(sortChoiceOf(parsed("sort:von"))).toBe("by");
  });

  it("is custom for another direction", () => {
    expect(sortChoiceOf(parsed("sort:name-ab"))).toBe("custom");
    expect(sortChoiceOf(parsed("sort:größe-auf"))).toBe("custom");
  });
});

describe("withSortChoice", () => {
  it("removes sort: for name", () => {
    expect(withSortChoice("Protokoll sort:größe", "name")).toBe("Protokoll");
  });

  it("writes the field so that the menu reads it back", () => {
    for (const field of [
      "changed",
      "changed-by",
      "by",
      "size",
      "uploaded",
    ] as const) {
      expect(sortChoiceOf(parsed(withSortChoice("Protokoll", field)))).toBe(
        field,
      );
    }
  });
});

describe("formatChoiceOf", () => {
  it("is all without format:", () => {
    expect(formatChoiceOf(parsed("Protokoll"))).toBe("all");
  });

  it("reads a group in either language", () => {
    expect(formatChoiceOf(parsed("format:bild"))).toBe("image");
    expect(formatChoiceOf(parsed("format:spreadsheet"))).toBe("spreadsheet");
    expect(formatChoiceOf(parsed("format:Präsentation"))).toBe("presentation");
  });

  it("reads pdf", () => {
    expect(formatChoiceOf(parsed("format:PDF"))).toBe("pdf");
  });

  it("is custom for what the menu cannot show", () => {
    expect(formatChoiceOf(parsed("-format:pdf"))).toBe("custom");
    expect(formatChoiceOf(parsed("format:docx"))).toBe("custom");
    expect(formatChoiceOf(parsed("format:pdf format:bild"))).toBe("custom");
  });
});

describe("withFormatChoice", () => {
  it("writes the German name of a group", () => {
    expect(withFormatChoice("Protokoll", "document")).toBe(
      "Protokoll format:dokument",
    );
  });

  it("writes pdf", () => {
    expect(withFormatChoice("", "pdf")).toBe("format:pdf");
  });

  it("removes format: for every format", () => {
    expect(withFormatChoice("Protokoll format:pdf", "all")).toBe("Protokoll");
  });

  it("writes formats the menu reads back", () => {
    for (const format of ["image", "presentation", "archive"] as const) {
      expect(formatChoiceOf(parsed(withFormatChoice("", format)))).toBe(format);
    }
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
