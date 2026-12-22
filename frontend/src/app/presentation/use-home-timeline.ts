import type { AtomFilterMenu } from "../../design-system/atoms/filter-menu/atom-filter-menu.tsx";
import { glyphs } from "../../design-system/icons/glyphs.ts";
import type { LifelineEntry } from "../../design-system/organisms/lifeline/org-lifeline.tsx";
import { type ComponentProps, useState } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { useFormat } from "../../core/i18n/public-api/format";
import { useBirthdays } from "../../features/birthdays/presentation/entry/use-birthdays";
import { useLeibLinks } from "../../features/bierfamilie/presentation/entry/use-leib-links";
import { useOccurrences } from "../../features/events/presentation/entry/use-occurrences";
import { useStatusChanges } from "../../features/members/presentation/entry/use-status-changes";
import { useSemesters } from "../../features/semesters/presentation/entry/use-semesters";
import { appMessages } from "./messages/app-messages";

type Source = "events" | "status" | "bierfamilie" | "birthdays";
const SOURCES: readonly Source[] = [
  "events",
  "status",
  "bierfamilie",
  "birthdays",
];
const SHOWN = "shown";
const HIDDEN = "hidden";
const HALF_YEAR_DAYS = 183;
const AHEAD_DAYS = 14;
const MAX_UPCOMING = 5;

/**
 * The semester choice of the start page: none if the caller may not see
 * semesters, otherwise the chosen one and all to choose from.
 */
export type HomeSemester =
  | { readonly kind: "none" }
  | {
      readonly kind: "chosen";
      readonly id: string;
      readonly options: readonly { value: string; label: string }[];
      readonly onChange: (id: string) => void;
    };

/**
 * The start page's timeline: what happens in the association during the
 * chosen semester, newest first, from Events, Members, Bierfamilie, and
 * Birthdays, each with only what the caller may see. It looks two weeks
 * ahead, with at most five upcoming entries, and marks today. Without a
 * semester, the half year up to today stands in. The filter shows or
 * hides each source.
 */
export function useHomeTimeline(): {
  semester: HomeSemester;
  entries: readonly LifelineEntry[];
  now: { readonly label: string; readonly position: number };
  filter: ComponentProps<typeof AtomFilterMenu>;
} {
  const messages = useMessages(appMessages).home;
  const format = useFormat();
  const semesters = useSemesters() ?? [];
  const [chosen, setChosen] = useState<string | null>(null);
  const [hidden, setHidden] = useState<readonly Source[]>([]);
  const today = isoDay(new Date());
  const semester =
    semesters.find((entry) => entry.id === chosen) ??
    semesters.find(
      (entry) => entry.startsOn <= today && today <= entry.endsOn,
    ) ??
    semesters[0];
  const from = semester?.startsOn ?? addDays(today, -HALF_YEAR_DAYS);
  const horizon = addDays(today, AHEAD_DAYS + 1);
  const end = semester === undefined ? horizon : addDays(semester.endsOn, 1);
  const to = end < horizon ? end : horizon;
  const occurrences = useOccurrences(from, to) ?? [];
  const statusChanges = useStatusChanges(from, to) ?? [];
  const leibLinks = useLeibLinks(from, to) ?? [];
  const birthdays = useBirthdays(from, to) ?? [];

  const sourceLabel: Record<Source, string> = {
    events: messages.sourceEvents,
    status: messages.sourceStatus,
    bierfamilie: messages.sourceBierfamilie,
    birthdays: messages.sourceBirthdays,
  };
  const entries: (Omit<LifelineEntry, "date" | "source"> & {
    day: string;
    from: Source;
  })[] = [
    ...occurrences.map((occurrence) => ({
      id: `event-${occurrence.eventId}-${occurrence.date}`,
      day: occurrence.date,
      from: "events" as const,
      title: occurrence.title,
      href: `/app/events/${occurrence.slug}`,
      detail: occurrence.isCancelled
        ? messages.cancelled
        : occurrence.locationName || undefined,
      glyph: glyphs.calendar,
      tone: "danger" as const,
      isFilled: true,
    })),
    ...statusChanges.map((change) => ({
      id: `status-${change.memberId}-${change.since}`,
      day: change.since,
      from: "status" as const,
      title: messages.status(change.memberName, change.statusName),
      href: `/app/profile/${change.memberId}`,
      glyph: glyphs.shieldCheck,
      tone: "primary" as const,
      isFilled: true,
    })),
    ...leibLinks.map((link) => ({
      id: `leib-${link.leibfuxId}`,
      day: link.since,
      from: "bierfamilie" as const,
      title: messages.leib(link.leibfuxName, link.leibburschName),
      href: `/app/profile/${link.leibfuxId}`,
      glyph: glyphs.link,
      tone: "neutral" as const,
    })),
    ...birthdays.map((birthday) => ({
      id: `birthday-${birthday.memberId}-${birthday.date}`,
      day: birthday.date,
      from: "birthdays" as const,
      title: messages.birthday(birthday.age, birthday.name),
      href: `/app/profile/${birthday.memberId}`,
      glyph: glyphs.cake,
      tone: "success" as const,
      isFilled: true,
    })),
  ];

  const shown = entries
    .filter((entry) => !hidden.includes(entry.from))
    .sort((a, b) => b.day.localeCompare(a.day));
  // Newest first, so the upcoming entries nearest to today come last.
  const upcoming = shown
    .filter((entry) => entry.day > today)
    .slice(-MAX_UPCOMING);
  const past = shown.filter((entry) => entry.day <= today);

  return {
    semester:
      semester === undefined
        ? { kind: "none" }
        : {
            kind: "chosen",
            id: semester.id,
            options: semesters.map((entry) => ({
              value: entry.id,
              label: entry.displayName,
            })),
            onChange: setChosen,
          },
    entries: [...upcoming, ...past].map(({ day, from: source, ...entry }) => ({
      ...entry,
      date: format.date(new Date(`${day}T00:00`), "long"),
      source: sourceLabel[source],
    })),
    now: {
      label: messages.today(format.date(new Date(`${today}T00:00`), "long")),
      position: upcoming.length,
    },
    filter: {
      label: messages.filter,
      sections: SOURCES.map((source) => ({
        id: source,
        title: sourceLabel[source],
        selectedId: hidden.includes(source) ? HIDDEN : SHOWN,
        options: [
          {
            id: SHOWN,
            label: messages.show,
            onSelect: () =>
              setHidden(hidden.filter((entry) => entry !== source)),
          },
          {
            id: HIDDEN,
            label: messages.hide,
            onSelect: () => setHidden([...hidden, source]),
          },
        ],
      })),
      reset: { label: messages.resetFilter, onReset: () => setHidden([]) },
    },
  };
}

/** The day of the form YYYY-MM-DD in local time. */
function isoDay(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00`);
  date.setDate(date.getDate() + days);
  return isoDay(date);
}
