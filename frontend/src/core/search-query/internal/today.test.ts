import { describe, expect, it } from "vitest";
import { dayIn } from "./today";

describe("dayIn", () => {
  it("returns the day in the given time zone, not in UTC", () => {
    const lateEvening = new Date("2026-12-22T23:30:00Z");

    expect(dayIn("Europe/Berlin", lateEvening)).toBe("2026-12-23");
    expect(dayIn("UTC", lateEvening)).toBe("2026-12-22");
    expect(dayIn("America/New_York", lateEvening)).toBe("2026-12-22");
  });

  it("pads month and day to two digits", () => {
    expect(dayIn("Europe/Berlin", new Date("2027-03-05T12:00:00Z"))).toBe(
      "2027-03-05",
    );
  });

  it("follows daylight saving time", () => {
    // 22:30 UTC is 00:30 the next day in Berlin's summer time (UTC+2),
    // but still 23:30 the same day in its winter time (UTC+1).
    expect(dayIn("Europe/Berlin", new Date("2026-07-14T22:30:00Z"))).toBe(
      "2026-07-15",
    );
    expect(dayIn("Europe/Berlin", new Date("2026-01-14T22:30:00Z"))).toBe(
      "2026-01-14",
    );
  });
});
