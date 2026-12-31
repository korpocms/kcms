import { describe, expect, it } from "vitest";
import { occurrenceItem } from "./use-occurrences-view-model";

const kneipe = {
  eventId: "event-1",
  slug: "kneipe",
  date: "2027-01-16",
  title: "Kneipe",
  description: "",
  locationName: "Kneipsaal",
  address: "",
  dressCode: "",
  startsAt: "2027-01-16T19:15:00Z",
  endsAt: "2027-01-16T23:00:00Z",
  isAllDay: false,
  isPublic: false,
  isCancelled: false,
  obligation: null,
};

const itemAt = (now: string, isAllDay = false) =>
  occurrenceItem({ ...kneipe, isAllDay }, "Europe/Berlin", now, () => {});

describe("occurrenceItem", () => {
  it("shows start and end as clocks in the zone, without timestamps", () => {
    const item = itemAt("2027-01-16T12:00:00Z");

    expect(item.start).toEqual({
      year: 2027,
      month: 1,
      day: 16,
      weekday: 6,
      hour: 20,
      minute: 15,
    });
    expect(item.end).toEqual({
      year: 2027,
      month: 1,
      day: 17,
      weekday: 0,
      hour: 0,
      minute: 0,
    });
    expect(item).not.toHaveProperty("startsAt");
    expect(item).not.toHaveProperty("endsAt");
    expect(item).not.toHaveProperty("timeZone");
  });

  it("is past once it ended, all-day only once its last day is over", () => {
    expect(itemAt("2027-01-16T22:59:00Z").isPast).toBe(false);
    expect(itemAt("2027-01-16T23:01:00Z").isPast).toBe(true);
    expect(itemAt("2027-01-17T12:00:00Z", true).isPast).toBe(false);
    expect(itemAt("2027-01-17T23:00:00Z", true).isPast).toBe(true);
  });
});
