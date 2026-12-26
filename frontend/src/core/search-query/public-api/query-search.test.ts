import { describe, expect, it, vi } from "vitest";
import {
  CUSTOM_CHOICE,
  choiceOf,
  type QueryFilter,
  sectionOf,
  suggestionsOf,
  withoutTypedTail,
} from "./query-search";
import { parseQuery, viewScope } from "./search-query";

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

  it("is custom for what the menu cannot show", () => {
    expect(choiceOf(parsed("Weber -status:Fux"), STATUS)).toEqual({
      kind: "custom",
      text: "-status:Fux",
    });
    expect(choiceOf(parsed("status:Senior"), STATUS)).toEqual({
      kind: "custom",
      text: "status:Senior",
    });
  });
});

describe("sectionOf", () => {
  it("selects every value without a filter and writes the chosen ones", () => {
    const write = vi.fn();
    const section = sectionOf(parsed("Weber"), STATUS, write);
    expect(section.selectedIds).toEqual(["fux", "bursch", "none"]);
    expect(section.options[0]).toEqual({ id: "fux", label: "Fux", count: 5 });
    section.onChange(["bursch", "none"]);
    expect(write).toHaveBeenCalledWith("Weber status:Bursch status:keiner");
  });

  it("offers a custom filter as one option that choosing replaces", () => {
    const write = vi.fn();
    const section = sectionOf(parsed("-status:Fux Weber"), STATUS, write);
    expect(section.selectedIds).toEqual([CUSTOM_CHOICE]);
    expect(section.options.at(-1)).toEqual({
      id: CUSTOM_CHOICE,
      label: "-status:Fux",
    });
    section.onChange([CUSTOM_CHOICE, "fux", "bursch", "none"]);
    expect(write).toHaveBeenCalledWith("Weber");
  });
});

describe("suggestionsOf", () => {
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
    const found = suggestionsOf(
      parsed("Weber status:f"),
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
