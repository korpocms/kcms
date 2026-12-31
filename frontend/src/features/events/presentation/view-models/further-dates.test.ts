import { describe, expect, it } from "vitest";
import {
  byDay,
  type DatedItem,
  datesToShow,
  type FurtherDate,
  type FurtherDateList,
  furtherItem,
  inOrder,
  monthSpan,
} from "./further-dates";
import { monthOfDay } from "./use-month-range";

const date: FurtherDate = {
  id: "d-1",
  slug: "stiftungsfest",
  date: "2027-05-15",
  href: "/app/elsewhere/stiftungsfest",
  title: "Stiftungsfest",
  organizer: "",
  startsAt: "2027-05-14T22:00:00Z",
  isAllDay: true,
  locationName: "",
  dressCode: "",
  badges: [],
  isCancelled: false,
  isPast: false,
};

const list: FurtherDateList = {
  dates: [date],
  timeZone: "Europe/Berlin",
  firstDay: date.date,
  lastDay: date.date,
};

const dated = (id: string, day: string, startsAt: string): DatedItem => ({
  date: day,
  startsAt,
  item: furtherItem({ ...date, id }, "Europe/Berlin", () => {}),
});

describe("furtherItem", () => {
  it("shows the start in the zone and opens by its slug", () => {
    const opened: string[] = [];
    const item = furtherItem(date, "Europe/Berlin", (slug) => {
      opened.push(slug);
    });

    expect(item.start).toMatchObject({ month: 5, day: 15, hour: 0 });
    item.onOpen();
    expect(opened).toEqual(["stiftungsfest"]);
  });
});

describe("the merged dates", () => {
  const events = [
    dated("event at 20", "2027-05-15", "2027-05-15T18:00:00Z"),
    dated("event next day", "2027-05-16", "2027-05-16T18:00:00Z"),
  ];
  const further = [
    dated("all day", "2027-05-15", "2027-05-14T22:00:00Z"),
    dated("also at 20", "2027-05-15", "2027-05-15T18:00:00.000Z"),
    dated("later month", "2027-06-01", "2027-06-01T17:00:00Z"),
  ];

  it("are in order of their start, events first at the same time", () => {
    const days = byDay(inOrder([...events, ...further]));

    expect(
      days.map((day) => [day.date, day.occurrences.map((item) => item.id)]),
    ).toEqual([
      ["2027-05-15", ["all day", "event at 20", "also at 20"]],
      ["2027-05-16", ["event next day"]],
      ["2027-06-01", ["later month"]],
    ]);
  });
});

describe("monthSpan", () => {
  const current = monthOfDay("2027-05-12");

  it("reaches over all lists", () => {
    expect(
      monthSpan(
        [
          { firstDay: "2027-02-01", lastDay: "2027-06-30" },
          { firstDay: "2027-04-01", lastDay: "2028-01-01" },
        ],
        current,
      ),
    ).toEqual({
      first: monthOfDay("2027-02-01"),
      last: monthOfDay("2028-01-01"),
    });
  });

  it("always holds the current month", () => {
    expect(monthSpan([{ firstDay: null, lastDay: null }], current)).toEqual({
      first: current,
      last: current,
    });
    expect(
      monthSpan([{ firstDay: "2028-01-01", lastDay: "2028-01-01" }], current),
    ).toEqual({ first: current, last: monthOfDay("2028-01-01") });
  });
});

describe("datesToShow", () => {
  const loaded = {
    kind: "loaded",
    data: "events",
    isRefreshing: false,
  } as const;
  const others = { kind: "loaded", data: list, isRefreshing: false } as const;
  const loading = { kind: "loading" } as const;
  const failed = {
    kind: "failed",
    failure: { kind: "unreachable" },
    previous: undefined,
    isRefreshing: false,
  } as const;

  it("holds what the filter chooses", () => {
    expect(datesToShow("all", loaded, others)).toMatchObject({
      events: "events",
      further: list,
    });
    expect(datesToShow("events", loaded, others)).toMatchObject({
      events: "events",
      further: undefined,
    });
    expect(datesToShow("further", loaded, others)).toMatchObject({
      events: undefined,
      further: list,
    });
  });

  it("keeps the events while further dates load or after they failed", () => {
    expect(datesToShow("all", loaded, loading)).toMatchObject({
      kind: "loaded",
      events: "events",
      notice: undefined,
    });
    expect(datesToShow("all", loaded, failed)).toMatchObject({
      kind: "loaded",
      events: "events",
      notice: "further-failed",
    });
    expect(datesToShow("events", loaded, failed)).toMatchObject({
      notice: undefined,
    });
  });

  it("fails for what alone is shown", () => {
    expect(datesToShow("further", loaded, failed).kind).toBe("further-failed");
    expect(datesToShow("further", failed, others).kind).toBe("loaded");
    expect(datesToShow("events", failed, others).kind).toBe("failed");
    expect(datesToShow("all", failed, others).kind).toBe("failed");
  });
});
