import { describe, expect, it } from "vitest";
import { eventsFor, rangesOf, todayOf } from "./event-search";

const events = [
  { title: "Silvesterfeier", firstDay: "2027-12-31" },
  { title: "Weihnachtskneipe", firstDay: "2026-12-12" },
  { title: "Stiftungsfest", firstDay: "2026-11-20" },
  { title: "Weihnachtskneipe", firstDay: "2021-12-11" },
];

describe("eventsFor", () => {
  it("suggests the events that have begun, newest first", () => {
    const shown = eventsFor(events, "", "2026-12-24");
    expect(shown.isSuggestion).toBe(true);
    expect(shown.events.map((event) => event.firstDay)).toEqual([
      "2026-12-12",
      "2026-11-20",
      "2021-12-11",
    ]);
  });

  it("finds events by every word of the query in the title or the day", () => {
    const shown = eventsFor(events, "weihnacht 2021", "2026-12-24");
    expect(shown.isSuggestion).toBe(false);
    expect(shown.events).toEqual([
      { title: "Weihnachtskneipe", firstDay: "2021-12-11" },
    ]);
  });

  it("offers every event of a semester, narrowed by the query", () => {
    const inWinter = (event: { firstDay: string }) =>
      event.firstDay >= "2026-10-01" && event.firstDay < "2027-04-01";
    expect(
      eventsFor(events, "", "2026-12-24", inWinter).events.map(
        (event) => event.firstDay,
      ),
    ).toEqual(["2026-12-12", "2026-11-20"]);
    const found = eventsFor(events, "stift", "2026-12-24", inWinter);
    expect(found.isSuggestion).toBe(false);
    expect(found.events.map((event) => event.title)).toEqual(["Stiftungsfest"]);
  });

  it("names today in the local time zone", () => {
    expect(todayOf(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
});

describe("rangesOf", () => {
  it("finds every occurrence of each word, without regard to case", () => {
    expect(rangesOf("Stammtisch im Stammhaus", ["stamm", "im"])).toEqual([
      [0, 5],
      [14, 19],
      [11, 13],
    ]);
  });
});
