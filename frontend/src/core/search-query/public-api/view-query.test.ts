import { describe, expect, it } from "vitest";
import { parseQuery, viewScope } from "./search-query";
import { queryMarks, tagSplit, viewQueryHint } from "./view-query";

const parsed = (text: string) =>
  parseQuery(text, {
    scope: viewScope("members"),
    timeZone: "Europe/Berlin",
    today: "2026-12-23",
  });

describe("queryMarks", () => {
  it("marks each keyword through its colon and its value", () => {
    expect(queryMarks(parsed("Weber status:Fux -status:Bursch"))).toEqual([
      { start: 6, end: 13, kind: "keyword" },
      { start: 13, end: 16, kind: "value" },
      { start: 17, end: 25, kind: "keyword" },
      { start: 25, end: 31, kind: "value" },
    ]);
  });

  it("puts problems first, so they win where marks overlap", () => {
    expect(queryMarks(parsed("status:"))).toEqual([
      { start: 0, end: 7, kind: "problem" },
      { start: 0, end: 7, kind: "keyword" },
    ]);
  });
});

describe("viewQueryHint", () => {
  it("is none without problems", () => {
    expect(viewQueryHint(parsed("Weber status:Fux"))).toBe("none");
  });

  it("sends keywords and OR the view lacks to the global search", () => {
    expect(viewQueryHint(parsed("Weber semester:WS24"))).toBe("outside-view");
    expect(viewQueryHint(parsed("Weber OR Müller"))).toBe("outside-view");
  });

  it("calls any other problem invalid", () => {
    expect(viewQueryHint(parsed("status:"))).toBe("invalid");
    expect(viewQueryHint(parsed("status: semester:WS24"))).toBe("invalid");
  });
});

describe("tagSplit", () => {
  it("leaves the tagged filters out of the text and shifts the marks", () => {
    const split = tagSplit(
      parsed("status:Fux Weber sort:name"),
      ["status"],
      false,
    );
    expect(split.text).toBe("Weber sort:name");
    expect(split.marks).toEqual([
      { start: 6, end: 11, kind: "keyword" },
      { start: 11, end: 15, kind: "value" },
    ]);
  });

  it("puts the tagged filters back in front of a new text", () => {
    const split = tagSplit(parsed("Weber status:Fux"), ["status"], false);
    expect(split.text).toBe("Weber ");
    expect(split.join("Müller")).toBe("status:Fux Müller");
    expect(split.join("")).toBe("status:Fux");
  });

  it("keeps a filter being typed at the end as text", () => {
    expect(tagSplit(parsed("Weber status:Fux"), ["status"], true).text).toBe(
      "Weber status:Fux",
    );
    expect(tagSplit(parsed("Weber status:Fux "), ["status"], true).text).toBe(
      "Weber ",
    );
  });
});
