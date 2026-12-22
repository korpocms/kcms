import { glyphs } from "../../design-system/icons/glyphs.ts";
import type { TimelineEntry } from "../../design-system/organisms/timeline/org-timeline.tsx";

// ponytail: static mock of the start page until events and birthdays have
// an API; replace with a query per semester then.
export const mockSemesters = [
  { value: "ws-2026", label: "WS 2026/27" },
  { value: "ss-2026", label: "SS 2026" },
] as const;

type Texts = {
  notRegistered: string;
  subscribeBirthdays: string;
  birthday: (age: number, name: string) => string;
};

const events: readonly [string, string][] = [
  ["17.12.2026", "Weihnachtsdinner"],
  ["15.12.2026", "3. KHG Frühschicht"],
  ["08.12.2026", "2. KHG Frühschicht"],
  ["07.12.2026", "3. AC/BC"],
  ["05.12.2026", "Nikolauskneipe"],
  ["04.12.2026", "Feuerzangenbowle"],
  ["01.12.2026", "1. KHG Frühschicht"],
  ["27.11.2026", "Weihnachtsbäckerei"],
];

const birthdays: readonly [string, number, string][] = [
  ["05.12.2026", 60, "Heiner Niehaus"],
  ["03.12.2026", 95, "Karl Gerd Otto"],
];

/**
 * The mocked entries of the start page, newest first.
 */
export function mockTimeline(texts: Texts): readonly TimelineEntry[] {
  const entries: TimelineEntry[] = [
    ...events.map(([date, title], index) => ({
      id: `event-${index}`,
      date,
      title,
      href: "/app/",
      glyph: glyphs.calendar,
      tone: "primary" as const,
      detail: { glyph: glyphs.minus, text: texts.notRegistered },
    })),
    ...birthdays.map(([date, age, name], index) => ({
      id: `birthday-${index}`,
      date,
      title: texts.birthday(age, name),
      href: "/app/",
      glyph: glyphs.cake,
      tone: "success" as const,
      detail: { glyph: glyphs.calendar, text: texts.subscribeBirthdays },
    })),
  ];
  return entries.sort((a, b) => sortKey(b.date).localeCompare(sortKey(a.date)));
}

function sortKey(date: string): string {
  return date.split(".").reverse().join("");
}
