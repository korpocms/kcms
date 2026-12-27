import { describe, expect, it } from "vitest";
import { pagesOf } from "./use-albums-view-model";

const semesters = {
  list: [
    { id: "ws26", name: "WS 2026/27", startsOn: "2026-10-01" },
    { id: "ss26", name: "SS 2026", startsOn: "2026-04-01" },
  ],
  semesterOf: () => undefined,
};

describe("pagesOf", () => {
  it("loads each semester up to the next, then the days before the first", () => {
    const pages = pagesOf(semesters, { semesterPasses: () => true });
    expect(pages.map((page) => [page.id, page.range])).toEqual([
      ["ws26", { from: "2026-10-01", to: null }],
      ["ss26", { from: "2026-04-01", to: "2026-10-01" }],
      ["before", { from: null, to: "2026-04-01" }],
    ]);
  });

  it("leaves out what the semester filters exclude", () => {
    const pages = pagesOf(semesters, {
      semesterPasses: (name) => name === "SS 2026",
    });
    expect(pages.map((page) => page.id)).toEqual(["ss26"]);
  });
});
