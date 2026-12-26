import { describe, expect, it } from "vitest";
import { criteriaFor } from "./criteria";
import type { ParsedQuery, Scope } from "./model";
import { parseQuery } from "./parser";
import { viewScope } from "./suggestions";

const GLOBAL: Scope = { kind: "global" };

function parse(
  text: string,
  scope: Scope = GLOBAL,
  today = "2026-12-23",
): ParsedQuery {
  return parseQuery(text, { scope, timeZone: "Europe/Berlin", today });
}

const codes = (parsed: ParsedQuery) =>
  parsed.problems.map((problem) => problem.code);

describe("keywords", () => {
  it("ignore case and accents, so geandert-nach: works", () => {
    const parsed = parse("GEANDERT-NACH:2025 Geändert-Von:Weber");
    expect(parsed.problems).toEqual([]);
    expect(parsed.tokens).toMatchObject([
      {
        type: "keyword",
        keyword: "changed-after",
        spelling: "GEANDERT-NACH",
        value: "2025",
      },
      {
        type: "keyword",
        keyword: "changed-by",
        spelling: "Geändert-Von",
        value: "Weber",
      },
    ]);
  });

  it("read ß and ss alike in sort fields", () => {
    expect(parse("typ:datei sort:groesse").sort).toBeUndefined();
    expect(parse("typ:datei sort:grösse-auf").sort).toEqual({
      field: "size",
      direction: "asc",
    });
    expect(parse("typ:datei sort:grosse").sort).toEqual({
      field: "size",
      direction: "desc",
    });
  });

  it("carry the range of a valid date keyword for chips", () => {
    expect(parse("ab:12.2025").tokens[0]).toMatchObject({
      keyword: "since",
      range: { from: "2025-12-01" },
    });
  });

  it("read status:keiner and status:none as members without a status", () => {
    for (const query of ["status:keiner", "status:None"]) {
      expect(criteriaFor(parse(query), "member")[0]?.filters).toEqual([
        { name: "status", values: ["none"], negated: false },
      ]);
    }
  });

  it("read discharged values in both languages", () => {
    expect(criteriaFor(parse("discharged:YES"), "charge")[0]?.filters).toEqual([
      { name: "discharged", values: ["yes"], negated: false },
    ]);
  });

  it("read a format extension without its dot, in lowercase", () => {
    expect(criteriaFor(parse("format:.PDF"), "file")[0]?.filters).toEqual([
      { name: "format", values: ["pdf"], negated: false },
    ]);
    expect(codes(parse("format:a/b"))).toEqual(["invalidFormat"]);
  });

  it("offer a fix for a type close to a known one", () => {
    expect(parse("typ:mitgleid").problems).toMatchObject([
      { code: "unknownType", fix: { replacement: "typ:mitglied" } },
    ]);
    expect(parse("-typ:dateii").problems).toMatchObject([
      { code: "unknownType", fix: { replacement: "-typ:datei" } },
    ]);
  });

  it("leave short unknown words with a colon as text", () => {
    const parsed = parse("vom:Weber bei:x");
    expect(parsed.problems).toEqual([]);
    expect(criteriaFor(parsed, "file")[0]?.words).toEqual([
      "vom:Weber",
      "bei:x",
    ]);
  });

  it("keep quotes in the fix of a keyword typo", () => {
    expect(parse('-semster:"WS 2025/26"').problems).toMatchObject([
      {
        code: "unknownKeyword",
        fix: { replacement: '-semester:"WS 2025/26"' },
      },
    ]);
  });
});

describe("type inference", () => {
  it("searches every kind without filters", () => {
    expect(parse("").kinds).toEqual([
      "member",
      "semester",
      "charge",
      "office",
      "file",
    ]);
    expect(parse("").groups).toHaveLength(1);
  });

  it("narrows to the kinds that understand every filter", () => {
    expect(parse("dechargiert:ja").kinds).toEqual(["charge"]);
    expect(parse("amt:Hauswart").kinds).toEqual(["office"]);
    expect(parse("endet-nach:2025").kinds).toEqual(["semester"]);
    expect(parse("status:Fux").kinds).toEqual(["member"]);
  });

  it("drops the excluded types from the inferred ones", () => {
    expect(parse("nach:2025 -typ:position").kinds).toEqual([
      "semester",
      "file",
    ]);
  });

  it("reports a filter that no kind understands with the others", () => {
    expect(parse("charge:x amt:Hauswart").problems).toMatchObject([
      { code: "filtersWithoutKind", keyword: "office" },
    ]);
  });

  it("names the filter of the chosen type that fits instead", () => {
    expect(parse("type:member type:position by:Weber").problems).toMatchObject([
      {
        code: "filterNotForType",
        kinds: ["member", "charge", "office"],
        fix: { replacement: "member:Weber" },
      },
    ]);
  });

  it("searches with OR each group's own kinds", () => {
    const parsed = parse("status:Fux OR von:Weber");
    expect(parsed.kinds).toEqual(["member", "file"]);
    expect(criteriaFor(parsed, "member")).toHaveLength(1);
    expect(criteriaFor(parsed, "file")).toHaveLength(1);
    expect(criteriaFor(parsed, "semester")).toEqual([]);
  });
});

describe("OR", () => {
  it("chains alternatives and multiplies separate ones", () => {
    expect(parse("a OR b OR c").groups.map((group) => group.words)).toEqual([
      ["a"],
      ["b"],
      ["c"],
    ]);
    expect(parse("a OR b c OR d").groups.map((group) => group.words)).toEqual([
      ["a", "c"],
      ["a", "d"],
      ["b", "c"],
      ["b", "d"],
    ]);
  });

  it("reports OR without an operand and ignores it", () => {
    const parsed = parse("OR a OR OR b OR");
    expect(codes(parsed)).toEqual([
      "orWithoutOperand",
      "orWithoutOperand",
      "orWithoutOperand",
      "orWithoutOperand",
    ]);
    expect(parsed.groups.map((group) => group.words)).toEqual([["a", "b"]]);
  });

  it("refuses sort: as an alternative", () => {
    expect(codes(parse("typ:datei sort:name OR x"))).toEqual([
      "invalidOrOperand",
    ]);
  });
});

describe("dates", () => {
  it("resolves heute with the day in the instance's time zone", () => {
    expect(
      criteriaFor(parse("nach:heute", GLOBAL, "2027-01-01"), "file")[0]?.dates,
    ).toEqual([{ field: "uploaded", from: "2027-01-02" }]);
    expect(
      criteriaFor(parse("vor:today", GLOBAL, "2027-01-01"), "semester")[0]
        ?.dates,
    ).toEqual([{ field: "start", to: "2026-12-31" }]);
  });

  it("reads a comma list as the keyword typed once per value", () => {
    const filters = (text: string) =>
      criteriaFor(parse(text), "member")[0]?.filters;
    expect(filters("status:Fux,Bursch")).toEqual([
      { name: "status", values: ["Fux", "Bursch"], negated: false },
    ]);
    expect(filters("status:Fux,Bursch")).toEqual(
      filters("status:Fux status:Bursch"),
    );
    expect(filters('status:"Fux, Alter Herr,keiner"')).toEqual([
      { name: "status", values: ["Fux", "Alter Herr", "none"], negated: false },
    ]);
    expect(criteriaFor(parse("format:bild,pdf"), "file")[0]?.filters).toEqual([
      {
        name: "format",
        values: expect.arrayContaining(["jpg", "pdf"]),
        negated: false,
      },
    ]);
  });

  it("reads the same date keyword twice as OR", () => {
    const parsed = parse("typ:datei in:2024 in:2026");
    expect(
      criteriaFor(parsed, "file").map((criteria) => criteria.dates),
    ).toEqual([
      [{ field: "uploaded", from: "2024-01-01", to: "2024-12-31" }],
      [{ field: "uploaded", from: "2026-01-01", to: "2026-12-31" }],
    ]);
  });

  it("reads different date keywords as AND", () => {
    expect(
      criteriaFor(parse("typ:datei ab:2024 bis:2025"), "file")[0]?.dates,
    ).toEqual([
      { field: "uploaded", from: "2024-01-01" },
      { field: "uploaded", to: "2025-12-31" },
    ]);
  });

  it("excludes a date as the days outside it", () => {
    expect(
      criteriaFor(parse("typ:datei -in:2025"), "file").map(
        (criteria) => criteria.dates,
      ),
    ).toEqual([
      [{ field: "uploaded", to: "2024-12-31" }],
      [{ field: "uploaded", from: "2026-01-01" }],
    ]);
    expect(
      criteriaFor(parse("typ:datei -nach:2025"), "file")[0]?.dates,
    ).toEqual([{ field: "uploaded", to: "2025-12-31" }]);
  });

  it("compares the end for semesters' end-date keywords", () => {
    expect(criteriaFor(parse("endet-in:2025"), "semester")[0]?.dates).toEqual([
      { field: "end", from: "2025-01-01", to: "2025-12-31" },
    ]);
  });
});

describe("sort", () => {
  it("takes the natural direction without one", () => {
    expect(parse("typ:semester sort:start").sort).toEqual({
      field: "start",
      direction: "desc",
    });
    expect(parse("typ:mitglied sort:name").sort).toEqual({
      field: "name",
      direction: "asc",
    });
    expect(parse("typ:datei sort:hochgeladen").sort).toEqual({
      field: "uploaded",
      direction: "desc",
    });
  });

  it("reads directions in both languages", () => {
    expect(parse("typ:semester sort:start-asc").sort).toEqual({
      field: "start",
      direction: "asc",
    });
    expect(parse("typ:datei sort:name-ab").sort).toEqual({
      field: "name",
      direction: "desc",
    });
    expect(parse("typ:datei sort:geändert-von-desc").sort).toEqual({
      field: "changed-by",
      direction: "desc",
    });
  });

  it("accepts one kind inferred from filters", () => {
    expect(parse("format:pdf sort:size").sort).toEqual({
      field: "size",
      direction: "desc",
    });
  });

  it("accepts Chargen and Ämter together", () => {
    expect(parse("typ:position sort:mitglied").sort).toEqual({
      field: "member",
      direction: "asc",
    });
  });

  it("reports a field the kind cannot be sorted by, with a fix when close", () => {
    expect(parse("typ:mitglied sort:size").problems).toMatchObject([
      { code: "unknownSortField" },
    ]);
    expect(parse("typ:datei sort:hochgeladn-ab").problems).toMatchObject([
      { code: "unknownSortField", fix: { replacement: "sort:hochgeladen-ab" } },
    ]);
  });

  it("uses the first sort: and reports the others", () => {
    const parsed = parse("typ:datei sort:name sort:size");
    expect(parsed.sort).toEqual({ field: "name", direction: "asc" });
    expect(codes(parsed)).toEqual(["duplicateSort"]);
  });

  it("puts the sort only into criteria of kinds it applies to", () => {
    expect(
      criteriaFor(parse("typ:position sort:semester-auf"), "office")[0]?.sort,
    ).toEqual({
      field: "semester",
      direction: "asc",
    });
  });
});

describe("views", () => {
  it("allow only their keywords and offer only those as fixes", () => {
    expect(parse("ordnr:x", viewScope("members")).problems).toEqual([]);
    expect(parse("formt:pdf", viewScope("files")).problems).toMatchObject([
      { code: "unknownKeyword", fix: { replacement: "format:pdf" } },
    ]);
  });

  it("read ordner: in the file explorer as unknown, keeping the open folder", () => {
    const parsed = parse("ordner:Alt", viewScope("files", "Vorstand"));
    expect(parsed.problems).toMatchObject([{ code: "unknownKeyword" }]);
    expect(criteriaFor(parsed, "file")[0]?.filters).toEqual([
      { name: "folder", values: ["Vorstand"], negated: false },
    ]);
  });

  it("narrow the Chargen table to the typed type", () => {
    expect(parse("typ:amt", viewScope("assignments")).kinds).toEqual([
      "office",
    ]);
    expect(parse("-typ:charge", viewScope("assignments")).kinds).toEqual([
      "office",
    ]);
    expect(parse("typ:position", viewScope("assignments")).kinds).toEqual([
      "charge",
      "office",
    ]);
  });

  it("refuse a type outside the Chargen table", () => {
    expect(parse("typ:mitglied", viewScope("assignments")).problems).toEqual([
      {
        start: 0,
        end: 12,
        code: "notAllowedInView",
        keyword: "type",
        kinds: ["charge", "office"],
      },
    ]);
  });

  it("refuse a filter the type in the Chargen table does not know", () => {
    expect(
      codes(parse("typ:amt dechargiert:ja", viewScope("assignments"))),
    ).toEqual(["filterNotForType"]);
  });

  it("refuse a type in the other views", () => {
    expect(codes(parse("typ:semester", viewScope("semesters")))).toEqual([
      "unknownKeyword",
    ]);
  });

  it("narrow the Chargen table to Chargen for charge:", () => {
    expect(parse("charge:x", viewScope("assignments")).kinds).toEqual([
      "charge",
    ]);
  });

  it("sort by their own fields", () => {
    expect(parse("sort:start-auf", viewScope("semesters")).sort).toEqual({
      field: "start",
      direction: "asc",
    });
  });
});

describe("limits", () => {
  it("refuses a query longer than 200 characters", () => {
    const parsed = parse(`${"a".repeat(201)}`);
    expect(parsed.problems).toEqual([
      { start: 200, end: 201, code: "queryTooLong" },
    ]);
    expect(parsed.kinds).toEqual([]);
    expect(parsed.groups).toEqual([]);
  });

  it("accepts 200 characters", () => {
    expect(parse("a".repeat(200)).problems).toEqual([]);
  });

  it("refuses more than 10 words and phrases", () => {
    const parsed = parse('a b c d e f g h i "j k" l');
    expect(parsed.problems).toMatchObject([
      { code: "tooManyWords", start: 24 },
    ]);
    expect(parsed.kinds).toEqual([]);
    expect(parse("a b c d e f g h i j").problems).toEqual([]);
  });

  it("refuses a query that expands to more than 32 OR groups", () => {
    const ors = "a OR b c OR d e OR f g OR h i OR j";
    expect(parse(ors).groups).toHaveLength(32);
    const parsed = parse(`${ors} -in:2020`);
    expect(codes(parsed)).toEqual(["tooManyAlternatives"]);
    expect(parsed.groups).toEqual([]);
  });

  it("refuses more than 10 filters, counting a view's folder", () => {
    const ten = Array.from({ length: 10 }, (_, index) => `von:p${index}`).join(
      " ",
    );
    expect(parse(ten).problems).toEqual([]);
    expect(codes(parse(`${ten} von:q`))).toEqual(["tooManyFilters"]);
    expect(codes(parse(ten, viewScope("files", "Vorstand")))).toEqual([
      "tooManyFilters",
    ]);
  });
});

describe("an empty keyword", () => {
  it("is unknown where the view lacks it, else filters nothing", () => {
    const files = (text: string) =>
      parseQuery(text, {
        scope: viewScope("files"),
        timeZone: "Europe/Berlin",
        today: "2026-12-27",
      }).problems.map((problem) => problem.code);
    expect(files("ordner:")).toEqual(["unknownKeyword"]);
    expect(files("format:")).toEqual([]);
  });
});
