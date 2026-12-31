import { describe, expect, it } from "vitest";
import { dateItem } from "./use-date-page-view-model";

const date = {
  id: "d-1",
  slug: "2027-05-15-125-stiftungsfest",
  date: "2027-05-15",
  name: "125. Stiftungsfest",
  startsAt: "2027-05-15T17:00:00Z",
  endsAt: "2027-05-15T21:59:59Z",
  timeZone: "Europe/Berlin",
  isAllDay: false,
  location: "Festsaal",
  dressCode: "Vollwichs",
  host: { id: "o-1", name: "KStV Askania-Burgundia Bonn" },
  isCancelled: false,
  participants: [],
  ownMemberId: null,
  canManage: false,
};

describe("dateItem", () => {
  it("shows the start as a clock in the zone with the host's name", () => {
    const item = dateItem(date);
    expect(item.start).toEqual({
      year: 2027,
      month: 5,
      day: 15,
      weekday: 6,
      hour: 19,
      minute: 0,
    });
    expect(item.hostName).toBe("KStV Askania-Burgundia Bonn");
  });

  it("keeps the day of an all-day date and leaves a missing host empty", () => {
    const item = dateItem({
      ...date,
      startsAt: "2027-05-14T22:00:00Z",
      isAllDay: true,
      host: null,
    });
    expect(item.start.day).toBe(15);
    expect(item.hostName).toBe("");
  });
});
