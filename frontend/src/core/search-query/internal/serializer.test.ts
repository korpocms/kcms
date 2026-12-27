import { describe, expect, it } from "vitest";
import { criteriaFor } from "./criteria";
import { parseQuery } from "./parser";
import { withKeyword, withSort } from "./serializer";
import { viewScope } from "./suggestions";

describe("withKeyword", () => {
  it("writes the controls of the research note", () => {
    expect(withKeyword("", "status", ["Fux"])).toBe("status:Fux");
    expect(withKeyword("", "status", ["keiner"])).toBe("status:keiner");
    expect(withKeyword("", "ends-since", ["heute"])).toBe("endet-ab:heute");
    expect(withKeyword("", "ends-before", ["heute"])).toBe("endet-vor:heute");
  });

  it("appends a new keyword after the text", () => {
    expect(withKeyword("Weber", "status", ["Fux"])).toBe("Weber status:Fux");
    expect(withKeyword("Weber  ", "status", ["Fux"])).toBe("Weber status:Fux");
  });

  it("replaces the keyword where it stands, keeping the rest as typed", () => {
    expect(
      withKeyword("Weber  status:Fux   Müller", "status", ["Bursch"]),
    ).toBe("Weber  status:Bursch   Müller");
  });

  it("replaces the included filters at the first, keeping excluded ones", () => {
    expect(
      withKeyword("status:Fux Weber status:Bursch x", "status", ["Alter Herr"]),
    ).toBe('status:"Alter Herr" Weber x');
    expect(
      withKeyword("-status:Fux Weber status:Bursch", "status", ["Fux"]),
    ).toBe("-status:Fux Weber status:Fux");
    expect(
      withKeyword("-status:Fux Weber", "status", ["Bursch"], "excluded"),
    ).toBe("-status:Bursch Weber");
    expect(
      withKeyword("-status:Fux status:Bursch", "status", null, "excluded"),
    ).toBe("status:Bursch");
    expect(withKeyword("-status:Fux status:Bursch", "status", null)).toBe("");
  });

  it("removes the keyword with its whitespace", () => {
    expect(withKeyword("status:Fux Weber", "status", null)).toBe("Weber");
    expect(withKeyword("Weber status:Fux", "status", null)).toBe("Weber");
    expect(withKeyword("Weber status:Fux Müller", "status", [])).toBe(
      "Weber status: Müller",
    );
    expect(withKeyword("status:Fux", "status", null)).toBe("");
    expect(withKeyword("Weber", "status", null)).toBe("Weber");
  });

  it("joins several values by commas, quoted for spaces", () => {
    expect(withKeyword("", "status", ["Fux", "Alter Herr"])).toBe(
      'status:"Fux,Alter Herr"',
    );
    expect(withKeyword("status:Fux status:Bursch", "status", ["Fux"])).toBe(
      "status:Fux",
    );
  });

  it("keeps the spelling the user typed", () => {
    expect(withKeyword("Ordner:Alt x", "folder", ["Neu"])).toBe("Ordner:Neu x");
    expect(withKeyword("geandert-von:A", "changed-by", ["B"])).toBe(
      "geandert-von:B",
    );
  });

  it("spells a new keyword in the query's language, German by default", () => {
    expect(withKeyword("by:Weber", "folder", ["Fotos"])).toBe(
      "by:Weber folder:Fotos",
    );
    expect(withKeyword("status:Fux", "folder", ["Fotos"])).toBe(
      "status:Fux ordner:Fotos",
    );
    expect(withKeyword("ends-after:2020", "ends-since", ["heute"])).toBe(
      "ends-after:2020 ends-since:today",
    );
  });

  it("finds keywords by any spelling", () => {
    expect(withKeyword("member:Weber x", "member", ["Müller"])).toBe(
      "member:Müller x",
    );
    expect(withKeyword("MITGLIED:Weber", "member", null)).toBe("");
  });

  it("leaves words that only look like the keyword alone", () => {
    expect(withKeyword('von Bülow "status:Fux"', "status", ["Bursch"])).toBe(
      'von Bülow "status:Fux" status:Bursch',
    );
  });
});

describe("withSort", () => {
  it("leaves out only the direction A to Z", () => {
    expect(withSort("", { field: "status", direction: "asc" })).toBe(
      "sort:status",
    );
    expect(withSort("", { field: "start", direction: "asc" })).toBe(
      "sort:start-auf",
    );
    expect(withSort("", { field: "changed-by", direction: "asc" })).toBe(
      "sort:geändert-von",
    );
    expect(withSort("", { field: "size", direction: "desc" })).toBe(
      "sort:größe-ab",
    );
    expect(withSort("", { field: "name", direction: "desc" })).toBe(
      "sort:name-ab",
    );
    expect(withSort("", { field: "size", direction: "asc" })).toBe(
      "sort:größe-auf",
    );
  });

  it("replaces the sort in place in its language", () => {
    expect(
      withSort("Weber sort:size-asc x", { field: "name", direction: "desc" }),
    ).toBe("Weber sort:name-desc x");
    expect(
      withSort("format:pdf sort:größe", {
        field: "uploaded",
        direction: "asc",
      }),
    ).toBe("format:pdf sort:hochgeladen-auf");
  });

  it("follows the query's language for a new sort", () => {
    expect(withSort("type:file x", { field: "size", direction: "asc" })).toBe(
      "type:file x sort:size-asc",
    );
  });

  it("removes the sort", () => {
    expect(withSort("Weber sort:name", null)).toBe("Weber");
  });
});

describe("round trips", () => {
  const context = { timeZone: "Europe/Berlin", today: "2026-12-23" };

  it.each([
    ["members", "status", ["Fux"]],
    ["members", "status", ["Alter Herr", "keiner"]],
    ["files", "format", ["bild"]],
    ["assignments", "discharged", ["nein"]],
    ["semesters", "ends-since", ["heute"]],
  ] as const)(
    "in the %s view, %s with %j reads back as written",
    (view, keyword, values) => {
      const text = withKeyword("Weber", keyword, values);
      const parsed = parseQuery(text, { ...context, scope: viewScope(view) });
      expect(parsed.problems).toEqual([]);
      const written = parsed.tokens.flatMap((token) =>
        token.type === "keyword" && token.keyword === keyword
          ? token.values
          : [],
      );
      expect(written).toEqual(values);
      expect(withKeyword(text, keyword, null)).toBe("Weber");
    },
  );

  it.each([
    ["members", { field: "status", direction: "asc" }],
    ["members", { field: "name", direction: "desc" }],
    ["semesters", { field: "start", direction: "asc" }],
    ["assignments", { field: "member", direction: "asc" }],
    ["files", { field: "size", direction: "desc" }],
    ["files", { field: "changed-by", direction: "desc" }],
  ] as const)("in the %s view, sort %j reads back as written", (view, sort) => {
    const parsed = parseQuery(withSort("Weber", sort), {
      ...context,
      scope: viewScope(view),
    });
    expect(parsed.problems).toEqual([]);
    expect(parsed.sort).toEqual(sort);
    expect(criteriaFor(parsed, parsed.kinds[0] ?? "member")[0]?.sort).toEqual(
      sort,
    );
  });
});
