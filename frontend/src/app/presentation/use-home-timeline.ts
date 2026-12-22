import type { AtomFilterMenu } from "../../design-system/atoms/filter-menu/atom-filter-menu.tsx";
import { glyphs } from "../../design-system/icons/glyphs.ts";
import type { LifelineEntry } from "../../design-system/organisms/lifeline/org-lifeline.tsx";
import type { PersonGridGroup } from "../../design-system/organisms/person-grid/org-person-grid.tsx";
import { type ComponentProps, useState } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { useFormat } from "../../core/i18n/public-api/format";
import { useBirthdays } from "../../features/birthdays/presentation/entry/use-birthdays";
import { useLeibLinks } from "../../features/bierfamilie/presentation/entry/use-leib-links";
import { useOccurrences } from "../../features/events/presentation/entry/use-occurrences";
import { useMemberPhotos } from "../../features/members/presentation/entry/use-member-photos";
import { useStatusChanges } from "../../features/members/presentation/entry/use-status-changes";
import { useSemesterChargen } from "../../features/semesters/presentation/entry/use-semester-chargen";
import { useSemesters } from "../../features/semesters/presentation/entry/use-semesters";
import { appMessages } from "./messages/app-messages";
import { profileHref } from "./navigation";

export type Source = "events" | "status" | "bierfamilie" | "birthdays";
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
 * A semester as the start page shows it, with days of the form
 * YYYY-MM-DD.
 */
export type SemesterPeriod = {
  readonly id: string;
  readonly displayName: string;
  readonly startsOn: string;
  readonly endsOn: string;
};

/**
 * A section of the start page: a semester with its card, or, if the
 * caller may not see semesters, the half year up to today without one.
 * from and to are days of the form YYYY-MM-DD, to excluded. Only the
 * current section looks ahead and marks today.
 */
export type HomeSection =
  | {
      readonly kind: "semester";
      readonly key: string;
      readonly semester: SemesterPeriod;
      readonly from: string;
      readonly to: string;
      readonly isCurrent: boolean;
    }
  | {
      readonly kind: "half-year";
      readonly key: string;
      readonly from: string;
      readonly to: string;
      readonly isCurrent: boolean;
    };

/**
 * The start page: the current semester first, then older ones as the
 * page scrolls on, and the filter that shows or hides each source in
 * all of them.
 */
export function useHomeTimeline(): {
  sections: readonly HomeSection[];
  hidden: readonly Source[];
  onReachEnd: () => void;
  filter: ComponentProps<typeof AtomFilterMenu>;
} {
  const messages = useMessages(appMessages).home;
  const semesters = useSemesters() ?? [];
  const [count, setCount] = useState(1);
  const [hidden, setHidden] = useState<readonly Source[]>([]);
  const today = isoDay(new Date());
  const horizon = addDays(today, AHEAD_DAYS + 1);
  const found = semesters.findIndex((entry) => entry.startsOn <= today);
  const current = found === -1 ? 0 : found;
  const shown = semesters.slice(current, current + count);
  const sourceLabel = sourceLabels(messages);

  return {
    sections:
      semesters.length === 0
        ? [
            {
              kind: "half-year",
              key: "half-year",
              from: addDays(today, -HALF_YEAR_DAYS),
              to: horizon,
              isCurrent: true,
            },
          ]
        : shown.map((semester, index) => {
            const end = addDays(semester.endsOn, 1);
            return {
              kind: "semester",
              key: semester.id,
              semester,
              from: semester.startsOn,
              to: index === 0 && horizon < end ? horizon : end,
              isCurrent: index === 0,
            };
          }),
    hidden,
    onReachEnd: () => {
      if (current + count < semesters.length) {
        setCount(count + 1);
      }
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

/**
 * What happens in a section, newest first, from Events, Members,
 * Bierfamilie, and Birthdays, each with only what the caller may see.
 * The current section has at most five upcoming entries and marks today.
 */
export function useSectionTimeline(
  section: HomeSection,
  hidden: readonly Source[],
): {
  entries: readonly LifelineEntry[];
  now?: { readonly label: string; readonly position: number };
} {
  const messages = useMessages(appMessages).home;
  const format = useFormat();
  const today = isoDay(new Date());
  const { from, to } = section;
  const occurrences = useOccurrences(from, to) ?? [];
  const statusChanges = useStatusChanges(from, to) ?? [];
  const leibLinks = useLeibLinks(from, to) ?? [];
  const birthdays = useBirthdays(from, to) ?? [];
  const sourceLabel = sourceLabels(messages);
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
    entries: [...upcoming, ...past].map(({ day, from: source, ...entry }) => ({
      ...entry,
      date: format.date(new Date(`${day}T00:00`), "long"),
      source: sourceLabel[source],
    })),
    now: section.isCurrent
      ? {
          label: messages.today(
            format.date(new Date(`${today}T00:00`), "long"),
          ),
          position: upcoming.length,
        }
      : undefined,
  };
}

/**
 * The card of a semester: its period and who held each Charge.
 */
export function useSemesterCard(semester: SemesterPeriod): {
  title: string;
  rows: readonly { label: string; value: string }[];
  chargen: PersonGridGroup;
} {
  const messages = useMessages(appMessages).home;
  const format = useFormat();
  const chargen = useSemesterChargen(semester.id) ?? [];
  const photos = useMemberPhotos(
    chargen.flatMap((charge) =>
      charge.holders.map((holder) => holder.memberId),
    ),
  );
  const day = (value: string): string =>
    format.date(new Date(`${value}T00:00`), "long");
  return {
    title: semester.displayName,
    rows: [
      {
        label: messages.period,
        value: `${day(semester.startsOn)} – ${day(semester.endsOn)}`,
      },
    ],
    chargen: {
      id: semester.id,
      people: chargen.flatMap((charge) =>
        charge.holders.map((holder) => ({
          id: `${charge.positionId} ${holder.memberId}`,
          name: holder.name,
          href: profileHref(holder.memberId),
          detail: charge.name,
          pictureUrl: photos.get(holder.memberId),
        })),
      ),
    },
  };
}

function sourceLabels(messages: {
  sourceEvents: string;
  sourceStatus: string;
  sourceBierfamilie: string;
  sourceBirthdays: string;
}): Record<Source, string> {
  return {
    events: messages.sourceEvents,
    status: messages.sourceStatus,
    bierfamilie: messages.sourceBierfamilie,
    birthdays: messages.sourceBirthdays,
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
