import { describe, expect, it, vi } from "vitest";
import {
  CUSTOM_CHOICE,
  choiceOf,
  completionsOf,
  dateSectionOf,
  emptyFilters,
  problemsOf,
  type QueryFilter,
  unknownKeywords,
  unknownValues,
  sectionOf,
  suggestionsOf,
  withoutTypedTail,
} from "./query-search";
import { criteriaFor, parseQuery, viewScope } from "./search-query";

const parsed = (text: string) =>
  parseQuery(text, {
    scope: viewScope("members"),
    timeZone: "Europe/Berlin",
    today: "2026-12-26",
  });

const STATUS: QueryFilter<never> = {
  keyword: "status",
  offers: "every",
  values: [
    { id: "fux", value: "Fux", label: "Fux", count: 5 },
    { id: "bursch", value: "Bursch", label: "Bursch", count: 7 },
    {
      id: "none",
      value: "none",
      spellings: ["keiner"],
      label: "Ohne Status",
    },
  ],
};

describe("choiceOf", () => {
  it("reads repeated filters as values that mean OR", () => {
    expect(choiceOf(parsed("status:fux Status:BURSCH"), STATUS)).toEqual({
      kind: "some",
      ids: ["fux", "bursch"],
    });
    expect(choiceOf(parsed("status:keiner"), STATUS)).toEqual({
      kind: "some",
      ids: ["none"],
    });
  });

  it("reads a value as the names it means, by the first level that finds any", () => {
    expect(choiceOf(parsed("status:Fux,bur"), STATUS)).toEqual({
      kind: "some",
      ids: ["fux", "bursch"],
    });
    expect(choiceOf(parsed("status:*sch"), STATUS)).toEqual({
      kind: "some",
      ids: ["bursch"],
    });
    expect(unknownValues(parsed("status:Bursh"), [STATUS])).toHaveLength(1);
  });

  it("is custom for values no option names", () => {
    expect(choiceOf(parsed("status:Senior"), STATUS)).toEqual({
      kind: "custom",
      text: "Senior",
    });
  });

  it("leaves excluded values to the excluded part", () => {
    expect(choiceOf(parsed("Weber -status:Fux"), STATUS)).toEqual({
      kind: "none",
    });
    const write = vi.fn();
    const section = sectionOf(
      parsed("status:Bursch -status:Fux"),
      STATUS,
      write,
    );
    expect(section.selectedIds).toEqual(["bursch"]);
    expect(section.excluded?.selectedIds).toEqual(["fux"]);
    section.excluded?.onUnset();
    expect(write).toHaveBeenLastCalledWith("status:Bursch");
    section.onUnset();
    expect(write).toHaveBeenLastCalledWith("-status:Fux");
  });
});

describe("sectionOf", () => {
  it("selects every value without a filter and writes the chosen ones", () => {
    const write = vi.fn();
    const section = sectionOf(parsed("Weber"), STATUS, write);
    expect(section.selectedIds).toEqual(["fux", "bursch", "none"]);
    expect(section.options[0]).toEqual({ id: "fux", label: "Fux", count: 5 });
    section.onChange(["bursch", "none"]);
    expect(write).toHaveBeenCalledWith("Weber status:Bursch,keiner");
  });

  it("edits the typed values as the tag's text", () => {
    const write = vi.fn();
    const section = sectionOf(parsed("Weber status:Fux,bur"), STATUS, write);
    expect(section.text?.value).toBe("Fux,bur");
    expect(section.text?.shown).toBe("Fux, bur… (Fux, Bursch)");
    section.text?.onChange("Fux, keiner");
    expect(write).toHaveBeenLastCalledWith("Weber status:Fux,keiner");
    section.text?.onChange("");
    expect(write).toHaveBeenLastCalledWith("Weber");
    expect(sectionOf(parsed("status:Fux"), STATUS, write).text?.shown).toBe(
      undefined,
    );
  });

  it("keeps a typed value while its names stay ticked", () => {
    const write = vi.fn();
    const section = sectionOf(
      parsed("status:bur"),
      {
        ...STATUS,
        values: [
          ...STATUS.values,
          {
            id: "inactive",
            value: "Inaktiver Bursch",
            label: "Inaktiver Bursch",
          },
        ],
      },
      write,
    );
    section.onChange(["bursch", "inactive", "fux"]);
    expect(write).toHaveBeenLastCalledWith("status:bur,Fux");
    section.onChange(["bursch"]);
    expect(write).toHaveBeenLastCalledWith("status:Bursch");
  });

  it("offers a custom filter as one option that choosing replaces", () => {
    const write = vi.fn();
    const section = sectionOf(parsed("status:Senior Weber"), STATUS, write);
    expect(section.selectedIds).toEqual([CUSTOM_CHOICE]);
    expect(section.options.at(-1)).toEqual({
      id: CUSTOM_CHOICE,
      label: "Senior",
    });
    section.onChange([CUSTOM_CHOICE, "fux", "bursch", "none"]);
    expect(write).toHaveBeenCalledWith("status: Weber");
  });

  it("keeps every value chosen on purpose as a set filter", () => {
    const write = vi.fn();
    expect(sectionOf(parsed("Weber"), STATUS, write).isSet).toBe(false);
    const all = sectionOf(parsed("status: Weber"), STATUS, write);
    expect(all.isSet).toBe(true);
    expect(all.selectedIds).toEqual(["fux", "bursch", "none"]);
    all.onUnset();
    expect(write).toHaveBeenCalledWith("Weber");
  });
});

describe("suggestionsOf", () => {
  it("offers the semesters a spelling of their names means", () => {
    const semesters: QueryFilter<never> = {
      keyword: "semester",
      offers: "every",
      values: ["WS 2017/18", "SS 2018", "WS 2018/19", "WS 2019/20"].map(
        (name) => ({ id: name, value: name, label: name }),
      ),
    };
    const labels = (shown: string) =>
      suggestionsOf(parsed(shown), shown, [semesters], vi.fn()).map(
        (entry) => entry.label,
      );
    expect(labels("Winter 18")).toEqual(["WS 2017/18", "WS 2018/19"]);
    expect(labels("WiSe 18/19")).toEqual(["WS 2018/19"]);
    expect(labels("sommer")).toEqual(["SS 2018"]);
  });

  it("offers the first values of each filter on an empty field", () => {
    const add = vi.fn();
    const found = suggestionsOf(parsed("status:Fux"), "", [STATUS], add);
    expect(found.map((entry) => entry.label)).toEqual([
      "Bursch",
      "Ohne Status",
    ]);
    found[0]?.onSelect();
    expect(add).toHaveBeenCalledWith(STATUS, STATUS.values[1], "");
  });

  it("offers the values that contain every word, without chosen ones", () => {
    const add = vi.fn();
    const found = suggestionsOf(parsed("status:Fux bu"), "bu", [STATUS], add);
    expect(found.map((entry) => entry.label)).toEqual(["Bursch"]);
    found[0]?.onSelect();
    expect(add).toHaveBeenCalledWith(STATUS, STATUS.values[1], "");
  });

  it("offers a keyword's values after it, keeping the words before", () => {
    const add = vi.fn();
    // The hook leaves out the filter typed at the end, as here.
    const found = suggestionsOf(
      parsed("Weber"),
      "Weber status:f",
      [STATUS],
      add,
    );
    expect(found.map((entry) => entry.label)).toEqual(["Fux"]);
    found[0]?.onSelect();
    expect(add).toHaveBeenCalledWith(STATUS, STATUS.values[0], "Weber");
  });
});

describe("withoutTypedTail", () => {
  it("leaves out a filter still being typed at the end", () => {
    const query = withoutTypedTail(parsed("status:Fux status:B"), true);
    expect(choiceOf(query, STATUS)).toEqual({ kind: "some", ids: ["fux"] });
    expect(withoutTypedTail(parsed("status:B"), false).tokens).toHaveLength(1);
  });
});

describe("problemsOf", () => {
  const problems = (text: string, write = vi.fn()) => {
    const query = parsed(text);
    return problemsOf(
      query,
      [...query.problems, ...unknownValues(query, [STATUS])],
      "members",
      [STATUS],
      write,
    );
  };

  it("offers the filter's values for a value it does not know", () => {
    const write = vi.fn();
    const [problem] = problems("Weber status:Fuxx", write);
    expect(problem).toMatchObject({
      part: "status:Fuxx",
      code: "unknownValue",
      keyword: "status",
      name: "status",
      offers: "values",
    });
    expect(problem?.fixes.map((fix) => fix.label)).toEqual([
      "Fux",
      "Bursch",
      "Ohne Status",
    ]);
    problem?.fixes[0]?.onSelect();
    expect(write).toHaveBeenCalledWith("Weber status:Fux");
  });

  it("finds no problem in an empty filter, which filters nothing", () => {
    expect(problems("Weber status:")).toEqual([]);
    expect(choiceOf(parsed("status:"), STATUS)).toEqual({ kind: "none" });
  });

  it("offers the view's keywords for a keyword it lacks", () => {
    const [problem] = problems("semester:WS24");
    expect(problem).toMatchObject({
      code: "unknownKeyword",
      offers: "keywords",
      name: "semester",
    });
    expect(problem?.fixes.map((fix) => fix.label)).toEqual([
      "status:",
      "sort:",
    ]);
  });

  it("offers the corrected spelling of a misspelt keyword", () => {
    const [problem] = problems("stauts:Fux");
    expect(problem).toMatchObject({ offers: "fix", keyword: "stauts" });
    expect(problem?.fixes.map((fix) => fix.label)).toEqual(["status:Fux"]);
  });

  it("removes the part with the spaces after it", () => {
    const write = vi.fn();
    problems("status:Fuxx Weber", write)[0]?.onRemove?.();
    expect(write).toHaveBeenCalledWith("Weber");
  });
});

describe("completionsOf", () => {
  it("completes a keyword from two letters, which it types", () => {
    const type = vi.fn();
    const [sort] = completionsOf(
      "Weber so",
      "members",
      [STATUS],
      type,
      vi.fn(),
    );
    expect(sort?.label).toBe("sort:");
    sort?.onSelect();
    expect(type).toHaveBeenCalledWith("Weber sort:");
    expect(completionsOf("s", "members", [STATUS], vi.fn(), vi.fn())).toEqual(
      [],
    );
  });

  it("offers every value of a keyword without a filter of the page", () => {
    const write = vi.fn();
    const values = completionsOf("sort:", "members", [STATUS], vi.fn(), write);
    expect(values.map((value) => value.label)).toEqual([
      "sort:name",
      "sort:status",
    ]);
    values[0]?.onSelect();
    expect(write).toHaveBeenCalledWith("sort:name");
  });

  it("leaves the values of a page's filter to the suggestions", () => {
    expect(
      completionsOf("status:", "members", [STATUS], vi.fn(), vi.fn()),
    ).toEqual([]);
  });
});

describe("sort fields of a view", () => {
  const inView = (view: "people" | "members", text: string) =>
    parseQuery(text, {
      scope: viewScope(view),
      timeZone: "Europe/Berlin",
      today: "2026-12-26",
    });

  it("offers the people page the orders of its menu", () => {
    const values = completionsOf("sort:", "people", [STATUS], vi.fn(), vi.fn());
    expect(values.map((value) => value.label)).toEqual([
      "sort:name",
      "sort:vorname",
      "sort:eintritt",
    ]);
  });

  it("keeps a local order out of other views and the criteria", () => {
    const people = inView("people", "sort:vorname");
    expect(people.problems).toEqual([]);
    expect(people.sort).toEqual({ field: "first-name", direction: "asc" });
    expect(criteriaFor(people, "member")[0]?.sort).toBeUndefined();
    expect(inView("members", "sort:vorname").problems[0]?.code).toBe(
      "unknownSortField",
    );
  });
});

describe("unknownValues", () => {
  it("reports a value the filter does not know, not a known one", () => {
    expect(unknownValues(parsed("status:Fuxx status:fux"), [STATUS])).toEqual([
      { start: 0, end: 11, code: "unknownValue", keyword: "status" },
    ]);
  });

  it("waits while the filter knows no values yet", () => {
    expect(
      unknownValues(parsed("status:Fuxx"), [{ ...STATUS, values: [] }]),
    ).toEqual([]);
  });
});

describe("unknownKeywords", () => {
  it("reads a word before a colon as a keyword the view does not know", () => {
    expect(unknownKeywords(parsed("gi: iuhiu 12:30"))).toEqual([
      { start: 0, end: 3, code: "unknownKeyword" },
    ]);
  });

  it("offers every keyword of the view in its place", () => {
    const query = parsed("gi: Weber");
    const [problem] = problemsOf(
      query,
      unknownKeywords(query),
      "members",
      [STATUS],
      vi.fn(),
    );
    expect(problem).toMatchObject({ part: "gi:", offers: "keywords" });
    expect(problem?.fixes.map((fix) => fix.label)).toEqual([
      "status:",
      "sort:",
    ]);
  });
});

describe("emptyFilters", () => {
  it("offers the values of an empty filter no section shows", () => {
    const query = parsed("sort: Weber");
    const [problem] = problemsOf(
      query,
      emptyFilters(query, [STATUS]),
      "members",
      [STATUS],
      vi.fn(),
    );
    expect(problem).toMatchObject({
      part: "sort:",
      kind: "empty",
      name: "sort",
      offers: "values",
    });
    expect(query.problems).toEqual([]);
  });

  it("leaves an empty keyword the view lacks to its problem", () => {
    const query = parseQuery("ordner:", {
      scope: viewScope("files"),
      timeZone: "Europe/Berlin",
      today: "2026-12-27",
    });
    expect(emptyFilters(query, [])).toEqual([]);
  });

  it("leaves an empty filter with a section to the section's tag", () => {
    expect(emptyFilters(parsed("status:"), [STATUS])).toEqual([]);
  });
});

describe("a filter of names", () => {
  const PEOPLE: QueryFilter<never> = {
    keyword: "status",
    offers: "every",
    values: [
      { id: "a", value: "Max Weber", label: "Max Weber" },
      { id: "b", value: "Anna Weber", label: "Anna Weber" },
    ],
  };

  it("takes part of a name, and flags only what matches no one", () => {
    expect(unknownValues(parsed("status:Web"), [PEOPLE])).toEqual([]);
    expect(unknownValues(parsed("status:Xyz"), [PEOPLE])).toHaveLength(1);
  });
});

describe("dateSectionOf", () => {
  const files = (text: string) =>
    parseQuery(text, {
      scope: viewScope("files"),
      timeZone: "Europe/Berlin",
      today: "2026-12-27",
    });

  it("reads the date filters as typed, with the days they leave", () => {
    const write = vi.fn();
    const section = dateSectionOf(
      files("Protokoll nach:2025"),
      "date",
      "2026-12-27",
      write,
    );
    expect(section.value).toBe("nach 2025");
    expect(section.from).toBe("2026-01-01");
    expect(section.to).toBe(undefined);
    expect(section.isSet).toBe(true);
    section.onRange("2026-01-01", "2026-03-31");
    expect(write).toHaveBeenLastCalledWith(
      "Protokoll ab:01.01.2026 bis:31.03.2026",
    );
    section.onUnset();
    expect(write).toHaveBeenLastCalledWith("Protokoll");
  });

  it("writes a quick range as in:, and knows it again", () => {
    const write = vi.fn();
    dateSectionOf(files("Protokoll"), "changed", "2026-12-27", write)
      .presets.find((preset) => preset.id === "last-year")
      ?.onSelect();
    expect(write).toHaveBeenLastCalledWith("Protokoll geändert-in:2025");
    const section = dateSectionOf(
      files("geändert-in:2025"),
      "changed",
      "2026-12-27",
      write,
    );
    expect(
      section.presets
        .filter((preset) => preset.isSelected)
        .map((preset) => preset.id),
    ).toEqual(["last-year"]);
  });
});
