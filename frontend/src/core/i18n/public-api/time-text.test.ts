import { describe, expect, it } from "vitest";
import { compactStartText, hoursText, timeWords, whenText } from "./time-text";

const words = timeWords["de-DE"];

/** Wall clocks of the days the cases use. */
const SAT = { year: 2027, month: 1, day: 16, weekday: 6 };
const SUN = { year: 2027, month: 1, day: 17, weekday: 0 };
const THU = { year: 2027, month: 6, day: 10, weekday: 4 };
const MIDNIGHT = { hour: 0, minute: 0 };

/** The cases of the time display of PRD 007 and ADR 038. */
const CASES = [
  {
    start: { ...SAT, hour: 20, minute: 0 },
    end: { ...SAT, hour: 23, minute: 0 },
    isAllDay: false,
    when: "Sa, 16.01.2027, 20 Uhr s.t. bis 23 Uhr",
    hours: "20 Uhr s.t. bis 23 Uhr",
    compact: "20 s.t.",
  },
  {
    start: { ...SAT, hour: 20, minute: 15 },
    end: { ...SUN, hour: 2, minute: 0 },
    isAllDay: false,
    when: "Sa, 16.01.2027, 20 Uhr c.t. bis So, 17.01.2027, 2 Uhr",
    hours: "20 Uhr c.t. bis 2 Uhr",
    compact: "20 c.t.",
  },
  {
    start: { ...THU, hour: 19, minute: 30 },
    end: { ...THU, hour: 23, minute: 15 },
    isAllDay: false,
    when: "Do, 10.06.2027, 19:30 Uhr bis 23:15 Uhr",
    hours: "19:30 Uhr bis 23:15 Uhr",
    compact: "19:30",
  },
  {
    start: { ...THU, hour: 20, minute: 45 },
    end: { ...THU, hour: 22, minute: 0 },
    isAllDay: false,
    when: "Do, 10.06.2027, 20:45 Uhr bis 22 Uhr",
    hours: "20:45 Uhr bis 22 Uhr",
    compact: "20:45",
  },
  {
    start: { ...SAT, ...MIDNIGHT },
    end: { ...SAT, ...MIDNIGHT },
    isAllDay: true,
    when: "Sa, 16.01.2027, ganztägig",
    hours: "ganztägig",
    compact: "ganztägig",
  },
  {
    start: { year: 2027, month: 5, day: 15, weekday: 6, ...MIDNIGHT },
    end: { year: 2027, month: 5, day: 17, weekday: 1, ...MIDNIGHT },
    isAllDay: true,
    when: "Sa, 15.05.2027 bis Mo, 17.05.2027, ganztägig",
    hours: "ganztägig",
    compact: "ganztägig",
  },
];

describe("times on screen", () => {
  it.each(CASES)("shows $when", ({ when, hours, compact, ...event }) => {
    expect(whenText(event, words)).toBe(when);
    expect(hoursText(event, words)).toBe(hours);
    expect(compactStartText(event, words)).toBe(compact);
  });

  it("names a month with its year", () => {
    expect(words.monthTitle(3, 2027)).toBe("März 2027");
  });
});
