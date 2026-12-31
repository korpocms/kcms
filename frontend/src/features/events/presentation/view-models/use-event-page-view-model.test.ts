import { describe, expect, it } from "vitest";
import { eventPageItem } from "./use-event-page-view-model";

describe("eventPageItem", () => {
  it("shows start and end as clocks in the zone, without timestamps", () => {
    const item = eventPageItem({
      eventId: "event-1",
      slug: "sommerfest",
      title: "Sommerfest",
      description: "",
      locationName: "Garten",
      address: "",
      dressCode: "Zivil",
      startsAt: "2027-06-10T18:15:00Z",
      endsAt: "2027-06-10T22:30:00Z",
      timeZone: "Europe/Berlin",
      isAllDay: false,
      isPublic: true,
      isCancelled: false,
      obligation: null,
    });

    expect(item).toEqual({
      title: "Sommerfest",
      start: {
        year: 2027,
        month: 6,
        day: 10,
        weekday: 4,
        hour: 20,
        minute: 15,
      },
      end: { year: 2027, month: 6, day: 11, weekday: 5, hour: 0, minute: 30 },
      isAllDay: false,
      locationName: "Garten",
      place: { kind: "house" },
      dressCode: "Zivil",
      description: "",
      visibility: "public",
      isCancelled: false,
      obligation: "",
    });
  });
});
