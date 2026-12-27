import { describe, expect, it } from "vitest";
import { KEYWORDS, keywordBySpelling } from "./catalogue";
import { fold } from "./fold";
import { defaultSort, keywordsFor, viewScope } from "./suggestions";

describe("the catalogue", () => {
  it("gives every spelling one keyword", () => {
    const spellings = KEYWORDS.flatMap((spec) =>
      spec.en === spec.de ? [fold(spec.en)] : [fold(spec.en), fold(spec.de)],
    );
    expect(new Set(spellings).size).toBe(spellings.length);
  });

  it("finds every spelling, ignoring case and accents", () => {
    for (const spec of KEYWORDS) {
      expect(keywordBySpelling(spec.de.toUpperCase())?.spec.name).toBe(
        spec.name,
      );
      expect(keywordBySpelling(fold(spec.en))?.spec.name).toBe(spec.name);
    }
  });
});

describe("keywordsFor", () => {
  it("offers every keyword but those of albums alone globally", () => {
    const keywords = keywordsFor({ kind: "global" });
    expect(keywords.map((keyword) => keyword.keyword)).toEqual(
      KEYWORDS.map((spec) => spec.name).filter((name) => name !== "photos"),
    );
    expect(keywords.find((keyword) => keyword.keyword === "office")).toEqual({
      keyword: "office",
      en: "office",
      de: "amt",
      value: "text",
      kinds: ["office"],
    });
    expect(
      keywords
        .find((keyword) => keyword.keyword === "type")
        ?.values?.map((value) => value.de),
    ).toEqual(["mitglied", "semester", "position", "charge", "amt", "datei"]);
  });

  it("offers only a view's keywords and sort fields", () => {
    const keywords = keywordsFor(viewScope("members"));
    expect(keywords.map((keyword) => keyword.keyword)).toEqual([
      "status",
      "sort",
    ]);
    expect(keywords[0]?.values).toEqual([
      { value: "none", en: "none", de: "keiner" },
    ]);
    expect(keywords[1]?.values?.map((value) => value.value)).toEqual([
      "name",
      "status",
    ]);
  });

  it("offers the Chargen table only the types within it", () => {
    const type = keywordsFor(viewScope("assignments")).find(
      (keyword) => keyword.keyword === "type",
    );
    expect(type?.values?.map((value) => value.value)).toEqual([
      "position",
      "charge",
      "office",
    ]);
  });

  it("lists the format groups with their extensions", () => {
    const format = keywordsFor(viewScope("files")).find(
      (keyword) => keyword.keyword === "format",
    );
    expect(format?.values?.map((value) => value.de)).toEqual([
      "bild",
      "dokument",
      "tabelle",
      "präsentation",
      "audio",
      "video",
      "archiv",
    ]);
    expect(format?.values?.[0]?.extensions).toContain("jpg");
  });

  it("offers the date and change-date keywords in the file explorer", () => {
    const names = keywordsFor(viewScope("files")).map(
      (keyword) => keyword.keyword,
    );
    expect(names).toEqual(
      expect.arrayContaining([
        "after",
        "changed-in",
        "by",
        "changed-by",
        "format",
      ]),
    );
    expect(names).not.toContain("ends-after");
    expect(names).not.toContain("folder");
  });
});

describe("defaultSort", () => {
  it("follows PRD 011", () => {
    expect(defaultSort("member")).toEqual({ field: "name", direction: "asc" });
    expect(defaultSort("semester")).toEqual({
      field: "start",
      direction: "desc",
    });
    expect(defaultSort("charge")).toEqual({
      field: "semester",
      direction: "desc",
    });
    expect(defaultSort("file")).toEqual({ field: "name", direction: "asc" });
  });
});
