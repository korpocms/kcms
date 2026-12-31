import { describe, expect, it } from "vitest";
import { dayOf, endOfDay, momentAt, startOfDay, wallClock } from "./wall-clock";

describe("wall clock", () => {
  it("follows the change to summer time", () => {
    expect(wallClock("2027-03-28T01:30:00Z", "Europe/Berlin")).toEqual({
      year: 2027,
      month: 3,
      day: 28,
      weekday: 0,
      hour: 3,
      minute: 30,
    });
  });

  it("turns days in the zone into UTC timestamps", () => {
    expect(startOfDay("2027-06-10", "Europe/Berlin")).toBe(
      "2027-06-09T22:00:00.000Z",
    );
    expect(endOfDay("2027-06-10", "Europe/Berlin")).toBe(
      "2027-06-10T21:59:59.000Z",
    );
    expect(momentAt("2027-01-16", "20:15", "Europe/Berlin")).toBe(
      "2027-01-16T19:15:00.000Z",
    );
    expect(dayOf("2027-06-09T22:00:00Z", "Europe/Berlin")).toBe("2027-06-10");
  });
});
