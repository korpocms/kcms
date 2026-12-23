import { describe, expect, it } from "vitest";
import { addDays, complementOf, parseDate, rangeOf } from "./dates";

const TODAY = "2026-12-23";

describe("parseDate", () => {
  it.each([
    ["01.12.2025", "2025-12-01", "2025-12-01"],
    ["1.2.2025", "2025-02-01", "2025-02-01"],
    ["12.2025", "2025-12-01", "2025-12-31"],
    ["2.2024", "2024-02-01", "2024-02-29"],
    ["2.2025", "2025-02-01", "2025-02-28"],
    ["2025", "2025-01-01", "2025-12-31"],
    ["2025-12-01", "2025-12-01", "2025-12-01"],
    ["2025-12", "2025-12-01", "2025-12-31"],
    ["1850", "1850-01-01", "1850-12-31"],
  ])("reads %s as %s to %s", (value, first, last) => {
    expect(parseDate(value, TODAY)).toEqual({ first, last });
  });

  it("reads heute and today as the given day, ignoring case", () => {
    expect(parseDate("heute", TODAY)).toEqual({ first: TODAY, last: TODAY });
    expect(parseDate("Today", TODAY)).toEqual({ first: TODAY, last: TODAY });
  });

  it.each([
    "01-12-2025",
    "12/01/2025",
    "31.02.2025",
    "13.2025",
    "2025-13",
    "2025-1-1",
    "25",
    "01.12.25",
    "0999",
    "gestern",
    "",
  ])("rejects %s as unclear", (value) => {
    expect(parseDate(value, TODAY)).toBeNull();
  });
});

describe("rangeOf", () => {
  const year = { first: "2025-01-01", last: "2025-12-31" };

  it("excludes the whole span for after and before", () => {
    expect(rangeOf("after", year)).toEqual({ from: "2026-01-01" });
    expect(rangeOf("before", year)).toEqual({ to: "2024-12-31" });
  });

  it("includes the span for since, until, and in", () => {
    expect(rangeOf("since", year)).toEqual({ from: "2025-01-01" });
    expect(rangeOf("until", year)).toEqual({ to: "2025-12-31" });
    expect(rangeOf("in", year)).toEqual({
      from: "2025-01-01",
      to: "2025-12-31",
    });
  });

  it("crosses month and leap-day ends", () => {
    expect(
      rangeOf("after", { first: "2024-02-29", last: "2024-02-29" }),
    ).toEqual({
      from: "2024-03-01",
    });
    expect(
      rangeOf("before", { first: "2025-03-01", last: "2025-03-31" }),
    ).toEqual({
      to: "2025-02-28",
    });
  });
});

describe("addDays and complementOf", () => {
  it("adds days across years, also for old years", () => {
    expect(addDays("2025-12-31", 1)).toBe("2026-01-01");
    expect(addDays("1900-01-01", -1)).toBe("1899-12-31");
  });

  it("gives the days outside a range", () => {
    expect(complementOf({ from: "2025-01-01", to: "2025-12-31" })).toEqual([
      { to: "2024-12-31" },
      { from: "2026-01-01" },
    ]);
    expect(complementOf({ from: "2026-01-01" })).toEqual([
      { to: "2025-12-31" },
    ]);
  });
});
