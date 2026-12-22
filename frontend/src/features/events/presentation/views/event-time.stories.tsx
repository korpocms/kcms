import { expect } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { eventsMessages } from "../messages/events-messages";
import {
  compactStartText,
  startOfDay,
  wallClock,
  whenText,
} from "./event-time";

const words = eventsMessages["de-DE"].time;

/**
 * The cases of the time display of PRD 007 and ADR 038, in Europe/Berlin
 * from UTC timestamps: winter is UTC+1, summer UTC+2.
 */
const CASES = [
  {
    event: { startsAt: "2027-01-16T19:00:00Z", endsAt: "2027-01-16T22:00:00Z" },
    when: "Sa, 16.01.2027, 20 Uhr s.t. bis 23 Uhr",
    compact: "20 s.t.",
  },
  {
    event: { startsAt: "2027-01-16T19:15:00Z", endsAt: "2027-01-17T01:00:00Z" },
    when: "Sa, 16.01.2027, 20 Uhr c.t. bis So, 17.01.2027, 2 Uhr",
    compact: "20 c.t.",
  },
  {
    event: { startsAt: "2027-06-10T17:30:00Z", endsAt: "2027-06-10T21:15:00Z" },
    when: "Do, 10.06.2027, 19:30 Uhr bis 23:15 Uhr",
    compact: "19:30",
  },
  {
    event: { startsAt: "2027-06-10T18:45:00Z", endsAt: "2027-06-10T20:00:00Z" },
    when: "Do, 10.06.2027, 20:45 Uhr bis 22 Uhr",
    compact: "20:45",
  },
  {
    event: {
      startsAt: "2027-01-15T23:00:00Z",
      endsAt: "2027-01-15T23:00:00Z",
      isAllDay: true,
    },
    when: "Sa, 16.01.2027, ganztägig",
    compact: "ganztägig",
  },
  {
    event: {
      startsAt: "2027-05-14T22:00:00Z",
      endsAt: "2027-05-16T22:00:00Z",
      isAllDay: true,
    },
    when: "Sa, 15.05.2027 bis Mo, 17.05.2027, ganztägig",
    compact: "ganztägig",
  },
].map((entry) => ({
  ...entry,
  event: {
    isAllDay: false,
    ...entry.event,
    timeZone: "Europe/Berlin",
  },
}));

const meta = preview.meta({
  title: "Features/Events/Times",
  component: OrgDataSection,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    title: "Zeiten",
    rows: CASES.map((entry) => ({
      label: `${entry.event.startsAt} · ${entry.compact}`,
      value: entry.when,
    })),
  },
});

export const Table = meta.story({
  play: async () => {
    for (const entry of CASES) {
      await expect(whenText(entry.event, words)).toBe(entry.when);
      await expect(compactStartText(entry.event, words)).toBe(entry.compact);
    }
    await expect(wallClock("2027-03-28T01:30:00Z", "Europe/Berlin")).toEqual({
      year: 2027,
      month: 3,
      day: 28,
      weekday: 0,
      hour: 3,
      minute: 30,
    });
    await expect(startOfDay("2027-06-10", "Europe/Berlin")).toBe(
      "2027-06-09T22:00:00.000Z",
    );
  },
});
