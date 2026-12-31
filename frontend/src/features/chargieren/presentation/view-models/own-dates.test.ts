import { describe, expect, it } from "vitest";
import { listRanges, ownDateList, ownDates } from "./own-dates";

const date = {
  id: "d-1",
  slug: "2027-05-15-125-stiftungsfest",
  date: "2027-05-15",
  name: "125. Stiftungsfest",
  startsAt: "2027-05-15T17:00:00Z",
  endsAt: "2027-05-15T21:59:59Z",
  isAllDay: false,
  location: "Festsaal",
  dressCode: "",
  host: { id: "o-1", name: "KStV Rheno-Palatia Köln" },
  isCancelled: false,
  participantCount: 3,
  isParticipant: true,
};
const list = {
  dates: [date],
  timeZone: "Europe/Berlin",
  firstDay: null,
  lastDay: null,
  canManage: false,
};

describe("ownDateList", () => {
  it("leaves out the dates others take part in", () => {
    const others = { ...date, id: "d-2", isParticipant: false };
    const own = ownDateList([
      { ...list, dates: [others, date] },
      { ...list, dates: [others] },
    ]);
    expect(own).toEqual({ dates: [date], timeZone: "Europe/Berlin" });
  });
});

describe("ownDates", () => {
  const own = { dates: [date], timeZone: "Europe/Berlin" };

  it("names the host after the name", () => {
    expect(ownDates(own, "2027-05-01T10:00:00Z")).toMatchObject([
      { title: "125. Stiftungsfest · KStV Rheno-Palatia Köln" },
    ]);
    expect(
      ownDates(
        { ...own, dates: [{ ...date, host: null }] },
        "2027-05-01T10:00:00Z",
      ),
    ).toMatchObject([{ title: "125. Stiftungsfest" }]);
  });

  it("is coming until its day ends in the instance's time zone", () => {
    // Midnight in Berlin is 22:00 UTC.
    expect(ownDates(own, "2027-05-15T21:59:59Z")).toMatchObject([
      { isPast: false, attendance: { kind: "takes-part" } },
    ]);
    expect(ownDates(own, "2027-05-15T22:00:00Z")).toMatchObject([
      { isPast: true, attendance: { kind: "took-part" } },
    ]);
  });
});

describe("listRanges", () => {
  it("asks once for as many days as a list may span", () => {
    const range = { from: "2026-10-01", to: "2027-11-05" };
    expect(listRanges(range)).toEqual([range]);
  });

  it("splits a longer range without a gap or an overlap", () => {
    expect(listRanges({ from: "2026-10-01", to: "2027-11-06" })).toEqual([
      { from: "2026-10-01", to: "2027-11-05" },
      { from: "2027-11-05", to: "2027-11-06" },
    ]);
  });
});
