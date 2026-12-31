import { describe, expect, it } from "vitest";
import { semesterChoices, semesterLabel } from "./semester";

describe("semesterLabel", () => {
  it.each([
    ["2014S", "SoSe 2014"],
    ["2014W", "WS 2014/15"],
    ["2008W", "WS 2008/09"],
    ["1999W", "WS 1999/00"],
  ])("writes %s as %s", (semester, label) => {
    expect(semesterLabel(semester)).toBe(label);
  });
});

describe("semesterChoices", () => {
  it("reach from next year back to 1945, newest first", () => {
    const choices = semesterChoices("2026-12-31");
    expect(choices.slice(0, 3)).toEqual(["2027W", "2027S", "2026W"]);
    expect(choices.slice(-2)).toEqual(["1945W", "1945S"]);
    expect(choices).toHaveLength(2 * (2027 - 1945 + 1));
    expect([...choices].sort().reverse()).toEqual(choices);
  });

  it("have a label each", () => {
    const labels = semesterChoices("2026-01-01").map(semesterLabel);
    expect(new Set(labels).size).toBe(labels.length);
  });
});
