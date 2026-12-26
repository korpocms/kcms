import { describe, expect, it } from "vitest";
import { parseQuery, viewScope } from "./search-query";
import {
  partProblems,
  queryMarks,
  tagSplit,
  withoutRanges,
} from "./view-query";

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

  it("marks a keyword with a problem as the problem alone", () => {
    expect(queryMarks(parsed("sort:alter"))).toEqual([
      { start: 0, end: 10, kind: "problem" },
    ]);
    expect(queryMarks(parsed("semester:WS24"))).toEqual([
      { start: 0, end: 13, kind: "problem" },
    ]);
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

describe("withoutRanges", () => {
  it("leaves out the parts, overlapping or not, with their spaces", () => {
    expect(
      withoutRanges("status: Weber sort:alter", [
        { start: 0, end: 7 },
        { start: 3, end: 7 },
        { start: 14, end: 24 },
      ]),
    ).toBe("Weber");
  });

  it("leaves a query that searches once its parts are gone", () => {
    const query = parsed("Weber semester:WS24");
    expect(
      parsed(withoutRanges(query.text, partProblems(query))).problems,
    ).toEqual([]);
  });
});

describe("tagSplit with parts", () => {
  it("leaves a part out of the text and puts it back on join", () => {
    const query = parsed("Weber semester:WS24");
    const split = tagSplit(query, [], false, partProblems(query));
    expect(split.text).toBe("Weber ");
    expect(split.join("Weber Müller")).toBe("semester:WS24 Weber Müller");
  });
});
