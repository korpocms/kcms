import { glyphs } from "../../design-system/icons/glyphs.ts";
import type { LifelineEntry } from "../../design-system/organisms/lifeline/org-lifeline.tsx";
import type { PersonGridGroup } from "../../design-system/organisms/person-grid/org-person-grid.tsx";
import { useState } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { useFormat } from "../../core/i18n/public-api/format";
import { useBirthdays } from "../../features/birthdays/presentation/entry/use-birthdays";
import { useLeibLinks } from "../../features/bierfamilie/presentation/entry/use-leib-links";
import { useOwnDates } from "../../features/chargieren/presentation/entry/use-own-dates";
import { useOccurrences } from "../../features/events/presentation/entry/use-occurrences";
import { useMemberPhotos } from "../../features/members/presentation/entry/use-member-photos";
import { useStatusChanges } from "../../features/members/presentation/entry/use-status-changes";
import {
  type SemesterCharge,
  type SemesterOffices,
  useSemesterChargen,
  useSemesterOffices,
} from "../../features/semesters/presentation/entry/use-semester-chargen";
import { useSemesters } from "../../features/semesters/presentation/entry/use-semesters";
import { semesterEndsBefore } from "../../features/semesters/presentation/entry/semester-days";
import { aroundToday } from "./home-dates";
import { appMessages } from "./messages/app-messages";
import { profileHref } from "./navigation";

export type Source =
  | "events"
  | "chargieren"
  | "status"
  | "bierfamilie"
  | "birthdays";
const HALF_YEAR_DAYS = 183;
const AHEAD_DAYS = 14;

/**
 * A semester as the start page shows it, with days of the form
 * YYYY-MM-DD.
 */
export type SemesterPeriod = {
  readonly id: string;
  readonly displayName: string;
  readonly startsOn: string;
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
 * page scrolls on, and the name of the semester in view, or the page's
 * description where there is none.
 */
export function useHomeTimeline(): {
  sections: readonly HomeSection[];
  description: string;
  onReachEnd: () => void;
  onSectionInView: (key: string) => void;
} {
  const messages = useMessages(appMessages).home;
  const semesters = useSemesters() ?? [];
  const [count, setCount] = useState(1);
  const [inView, setInView] = useState<string | null>(null);
  const today = isoDay(new Date());
  const horizon = addDays(today, AHEAD_DAYS + 1);
  const found = semesters.findIndex((entry) => entry.startsOn <= today);
  const current = found === -1 ? 0 : found;
  const shown = semesters.slice(current, current + count);
  const semesterInView =
    shown.find((semester) => semester.id === inView) ?? shown[0];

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
            const end = semesterEndsBefore(semesters, semester) ?? horizon;
            return {
              kind: "semester",
              key: semester.id,
              semester,
              from: semester.startsOn,
              to: index === 0 && horizon < end ? horizon : end,
              isCurrent: index === 0,
            };
          }),
    description: semesterInView?.displayName ?? messages.message,
    onReachEnd: () => {
      if (current + count < semesters.length) {
        setCount(count + 1);
      }
    },
    onSectionInView: setInView,
  };
}

/**
 * What happens in a section, newest first, from Events, Members,
 * Bierfamilie, and Birthdays, each with only what the caller may see, and
 * the own Chargiertermine with seesChargieren. The current section has at
 * most five upcoming entries and marks today. notices say what failed to
 * load.
 */
export function useSectionTimeline(
  section: Pick<HomeSection, "from" | "to" | "isCurrent">,
  hidden: readonly Source[],
  seesChargieren: boolean,
): {
  entries: readonly LifelineEntry[];
  notices: readonly string[];
  now?: { readonly label: string; readonly position: number };
} {
  const messages = useMessages(appMessages).home;
  const format = useFormat();
  const today = isoDay(new Date());
  const { from, to } = section;
  const occurrences = useOccurrences(from, to) ?? [];
  const ownDates = useOwnDates(seesChargieren ? { from, to } : null);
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
      detail: occurrence.locationName || undefined,
      glyph: glyphs.calendar,
      ...(occurrence.isCancelled
        ? {
            tone: "neutral" as const,
            isStruck: true,
            noteLabel: messages.cancelled,
            noteTone: "danger" as const,
          }
        : { tone: "danger" as const, isFilled: true }),
    })),
    ...ownDates.dates.map((date) => ({
      id: `chargieren-${date.id}`,
      day: date.date,
      from: "chargieren" as const,
      title: date.title,
      detail: date.locationName || undefined,
      glyph: glyphs.calendar,
      tone: "neutral" as const,
      ...(date.isCancelled
        ? {
            isStruck: true,
            noteLabel: messages.cancelled,
            noteTone: "danger" as const,
          }
        : { noteLabel: date.badge.label, noteTone: date.badge.tone }),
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

  const { upcoming, past } = aroundToday(
    entries.filter((entry) => !hidden.includes(entry.from)),
    today,
  );

  return {
    entries: [...upcoming, ...past].map(({ day, from: source, ...entry }) => ({
      ...entry,
      date: format.date(new Date(`${day}T00:00`), "long"),
      source: sourceLabel[source],
    })),
    notices: ownDates.hasFailed ? [messages.ownDatesFailed] : [],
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
 * The heading of a semester on the start page: its name and its days,
 * and who held each Charge.
 */
export function useSemesterSection(section: {
  semester: SemesterPeriod;
  to: string;
  isCurrent: boolean;
}): {
  title: string;
  period: string;
  chargen: PersonGridGroup;
} {
  const messages = useMessages(appMessages).home;
  const format = useFormat();
  const chargen = useSemesterChargen(section.semester.id) ?? [];
  const photos = useMemberPhotos(memberIdsOf(chargen));
  const day = (value: string): string =>
    format.date(new Date(`${value}T00:00`), "long");
  // The current semester's to is only how far the timeline looks ahead.
  return {
    title: section.semester.displayName,
    period: section.isCurrent
      ? messages.since(day(section.semester.startsOn))
      : messages.period(
          day(section.semester.startsOn),
          day(addDays(section.to, -1)),
        ),
    chargen: officesGroup(section.semester.id, undefined, chargen, photos),
  };
}

/**
 * The semester with its Chargen and Ämter, and the start of the one after
 * it, where it ends. Missing if there is no such semester or the caller
 * may not see it.
 */
export function useSemesterLookup(semesterId: string):
  | { readonly kind: "missing" }
  | { readonly kind: "loading" }
  | {
      readonly kind: "found";
      readonly semester: SemesterOffices;
      readonly nextStartsOn: string | undefined;
      readonly neighbours: readonly SemesterNeighbour[];
    } {
  const messages = useMessages(appMessages).semester;
  const offices = useSemesterOffices(semesterId);
  const semesters = useSemesters();
  if (offices === "missing") {
    return { kind: "missing" };
  }
  if (offices === undefined || semesters === undefined) {
    return { kind: "loading" };
  }
  // Newest first, so the older semester follows this one in the list.
  const index = semesters.findIndex((entry) => entry.id === semesterId);
  const older = semesters[index + 1];
  const newer = index > 0 ? semesters[index - 1] : undefined;
  return {
    kind: "found",
    semester: offices,
    nextStartsOn: semesterEndsBefore(semesters, offices),
    neighbours: [
      ...(older === undefined
        ? []
        : [
            {
              semesterId: older.id,
              label: messages.previous(older.displayName),
            },
          ]),
      ...(newer === undefined
        ? []
        : [{ semesterId: newer.id, label: messages.next(newer.displayName) }]),
    ],
  };
}

/**
 * A semester next to the one shown, with the label of the button that
 * opens its page.
 */
export type SemesterNeighbour = {
  readonly semesterId: string;
  readonly label: string;
};

/**
 * The page of a semester: its name, its days, and its Chargen and Ämter
 * with their holders. from and to, each YYYY-MM-DD, to excluded, are the
 * days its sections cover: up to nextStartsOn, the start of the
 * following semester, where this one ends; the newest semester looks
 * ahead two weeks.
 */
export function useSemesterPage(
  semester: SemesterOffices,
  nextStartsOn: string | undefined,
): {
  title: string;
  description: string;
  chargen: PersonGridGroup;
  aemter: PersonGridGroup;
  from: string;
  to: string;
} {
  const messages = useMessages(appMessages).semester;
  const format = useFormat();
  const photos = useMemberPhotos(
    memberIdsOf([...semester.chargen, ...semester.aemter]),
  );
  const day = (value: string): string =>
    format.date(new Date(`${value}T00:00`), "long");
  return {
    title: semester.displayName,
    description:
      nextStartsOn === undefined
        ? day(semester.startsOn)
        : messages.period(
            day(semester.startsOn),
            day(addDays(nextStartsOn, -1)),
          ),
    chargen: officesGroup("chargen", undefined, semester.chargen, photos),
    aemter: officesGroup("aemter", undefined, semester.aemter, photos),
    from: semester.startsOn,
    to: nextStartsOn ?? addDays(isoDay(new Date()), AHEAD_DAYS + 1),
  };
}

function memberIdsOf(charges: readonly SemesterCharge[]): string[] {
  return [
    ...new Set(
      charges.flatMap((charge) =>
        charge.holders.map((holder) => holder.memberId),
      ),
    ),
  ];
}

function officesGroup(
  id: string,
  title: string | undefined,
  charges: readonly SemesterCharge[],
  photos: ReadonlyMap<string, string>,
): PersonGridGroup {
  return {
    id,
    title,
    people: charges.flatMap((charge) =>
      charge.holders.map((holder) => ({
        id: `${charge.positionId} ${holder.memberId}`,
        name: holder.name,
        href: profileHref(holder.memberId),
        detail: charge.name,
        pictureUrl: photos.get(holder.memberId),
      })),
    ),
  };
}

function sourceLabels(messages: {
  sourceEvents: string;
  sourceChargieren: string;
  sourceStatus: string;
  sourceBierfamilie: string;
  sourceBirthdays: string;
}): Record<Source, string> {
  return {
    events: messages.sourceEvents,
    chargieren: messages.sourceChargieren,
    status: messages.sourceStatus,
    bierfamilie: messages.sourceBierfamilie,
    birthdays: messages.sourceBirthdays,
  };
}

/** The day of the form YYYY-MM-DD in local time. */
/** The day of a date in the browser, YYYY-MM-DD. */
export function isoDay(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

/** The day, YYYY-MM-DD, that many days after day. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00`);
  date.setDate(date.getDate() + days);
  return isoDay(date);
}
