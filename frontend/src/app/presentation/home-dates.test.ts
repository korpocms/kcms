import { describe, expect, it } from "vitest";
import { aroundToday, comingDates } from "./home-dates";

const event = (id: string, date: string, time = "18:00") => ({
  id,
  date,
  startsAt: `${date}T${time}:00Z`,
});
const own = (id: string, date: string, time = "18:00", isPast = false) => ({
  ...event(id, date, time),
  isPast,
});
const ids = (dates: ReturnType<typeof comingDates>) =>
  dates.map(({ date }) => ("id" in date ? date.id : undefined));

describe("comingDates", () => {
  it("merges both kinds by day and start, events first at the same time", () => {
    expect(
      ids(
        comingDates(
          [event("stammtisch", "2027-05-13"), event("ahc", "2027-05-22")],
          [
            own("same-time", "2027-05-13"),
            own("earlier", "2027-05-13", "16:00"),
            // An all-day one starts at midnight in Berlin, the day before in UTC.
            {
              ...own("vv", "2027-05-22"),
              startsAt: "2027-05-21T22:00:00Z",
            },
          ],
        ),
      ),
    ).toEqual(["earlier", "stammtisch", "same-time", "vv", "ahc"]);
  });

  it("puts an own one in the place of a later event in a card of four", () => {
    const events = ["13", "19", "20", "27"].map((day) =>
      event(`e${day}`, `2027-05-${day}`),
    );
    expect(
      ids(comingDates(events, [own("vv", "2027-05-22")]).slice(0, 4)),
    ).toEqual(["e13", "e19", "e20", "vv"]);
  });

  it("leaves out own ones whose day is over", () => {
    expect(
      ids(
        comingDates(
          [],
          [
            own("over", "2027-05-11", "18:00", true),
            own("today", "2027-05-12", "06:00"),
          ],
        ),
      ),
    ).toEqual(["today"]);
  });
});

describe("aroundToday", () => {
  const entry = (day: string) => ({ day: `2027-05-${day}` });

  it("counts today among what happened, below the mark of today", () => {
    expect(
      aroundToday([entry("11"), entry("13"), entry("12")], "2027-05-12"),
    ).toEqual({
      upcoming: [entry("13")],
      past: [entry("12"), entry("11")],
    });
  });

  it("keeps the five upcoming entries nearest to today", () => {
    const days = ["19", "13", "18", "14", "17", "15", "16"].map(entry);
    expect(aroundToday(days, "2027-05-12").upcoming).toEqual(
      ["17", "16", "15", "14", "13"].map(entry),
    );
  });
});
