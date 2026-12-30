import { describe, expect, it } from "vitest";
import { foundingDateText } from "./founding-date";

describe("the founding date", () => {
  it("names day, month, and year when all are known", () => {
    expect(foundingDateText({ year: 1853, month: 12, day: 6 })).toBe(
      "06.12.1853",
    );
  });

  it("names month and year without a day", () => {
    expect(foundingDateText({ year: 1853, month: 12, day: null })).toBe(
      "12.1853",
    );
    expect(foundingDateText({ year: 1901, month: 4, day: null })).toBe(
      "04.1901",
    );
  });

  it("names only the year without a month", () => {
    expect(foundingDateText({ year: 1853, month: null, day: null })).toBe(
      "1853",
    );
  });

  it("leaves out a day without its month", () => {
    expect(foundingDateText({ year: 1853, month: null, day: 6 })).toBe("1853");
  });
});
