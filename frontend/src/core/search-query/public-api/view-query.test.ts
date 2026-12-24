import { describe, expect, it } from "vitest";
import { parseQuery, viewScope } from "./search-query";
import { queryMarks, viewQueryHint } from "./view-query";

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
