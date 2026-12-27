import { glyphs } from "../../design-system/icons/glyphs.ts";
import type { AgendaEntry } from "../../design-system/organisms/agenda/org-agenda.tsx";
import type { CoverGridCard } from "../../design-system/organisms/cover-grid/org-cover-grid.tsx";
import type { TaskListItem } from "../../design-system/organisms/task-list/org-task-list.tsx";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { type ReactElement, useState } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { type Format, useFormat } from "../../core/i18n/public-api/format";
import { useBirthdays } from "../../features/birthdays/presentation/entry/use-birthdays";
import { useOccurrences } from "../../features/events/presentation/entry/use-occurrences";
import { useBierfamilieTasks } from "../../features/bierfamilie/presentation/entry/use-bierfamilie-tasks";
import { useOwnMember } from "../../features/members/presentation/entry/own-member";
import {
  type MemberProfileTask,
  useProfileTasks,
} from "../../features/members/presentation/entry/use-profile-tasks";
import { usePhotosOverview } from "../../features/photos/presentation/entry/use-photos-overview";
import { useOpenRequestCount } from "../../features/registration/presentation/entry/open-requests-count";
import { useSemesterTasks } from "../../features/semesters/presentation/entry/use-semester-tasks";
import { useSemesters } from "../../features/semesters/presentation/entry/use-semesters";
import { appMessages } from "./messages/app-messages";
import { profileHref } from "./navigation";
import { photosAlbumHref } from "./photos-route";
import { addDays, isoDay } from "./use-home-timeline";
import { usePhotosSemesters } from "./use-photos-semesters";

const EVENTS_AHEAD_DAYS = 90;
const MAX_EVENTS = 3;
const BIRTHDAYS_AHEAD_DAYS = 60;
const MAX_BIRTHDAYS = 5;
const OVERVIEW = "ueberblick";
const OWN_PROFILE = "/app/profile";

/** Which birthdays the overview shows: the milestones, the default, or all. */
export type BirthdayKind = "milestones" | "all";

/** The IDs of the birthday filter's options. */
export const BIRTHDAY_FILTERS = {
  milestones: "milestones",
  all: "all",
} as const;

/** The IDs of the start page's views. */
export const HOME_VIEWS = {
  overview: "overview",
  timeline: "timeline",
} as const;

/**
 * What the overview needs to know of the signed-in user: the name the
 * greeting falls back to, and which cards and tasks may load.
 */
export type OverviewUser = {
  readonly displayName: string;
  readonly seesPhotos: boolean;
  readonly managesRegistrations: boolean;
  readonly managesSemesters: boolean;
};

/**
 * The views of the start page: the timeline, the default, or the
 * overview of what is next.
 */
export type HomeView = "timeline" | "overview";

/** The start page's address search: ?ansicht=ueberblick for the overview. */
export type HomeSearch = { readonly ansicht?: typeof OVERVIEW };

/** Reads the start page's view from the address; anything else is the timeline. */
export function validateHomeSearch(
  search: Record<string, unknown>,
): HomeSearch {
  return search.ansicht === OVERVIEW ? { ansicht: OVERVIEW } : {};
}

/** The view of the start page in the address, and the switch between them. */
export function useHomeView(): {
  readonly view: HomeView;
  readonly onViewChange: (view: string) => void;
} {
  const navigate = useNavigate();
  const ansicht = useSearch({ strict: false }).ansicht;
  return {
    view: ansicht === OVERVIEW ? "overview" : "timeline",
    onViewChange: (view) => {
      void navigate({
        to: "/",
        search: (previous) => ({
          ...previous,
          ansicht: view === "overview" ? OVERVIEW : undefined,
        }),
      });
    },
  };
}

/**
 * A card of the overview. Cards with nothing to show are left out,
 * except the next events and the birthdays, which say so.
 */
export type OverviewCard =
  | {
      readonly kind: "events";
      readonly id: string;
      readonly entries: readonly AgendaEntry[];
    }
  | {
      readonly kind: "tasks";
      readonly id: string;
      readonly items: readonly TaskListItem[];
      /** Says what went wrong, such as a refused confirmation. */
      readonly notices: readonly string[];
    }
  | {
      readonly kind: "birthdays";
      readonly id: string;
      readonly entries: readonly AgendaEntry[];
      readonly filter: BirthdayKind;
      readonly onFilterChange: (filter: string) => void;
    }
  | {
      readonly kind: "photos";
      readonly id: string;
      readonly album: CoverGridCard;
    };

/**
 * The overview of the start page: a greeting by the time of day, the
 * current semester, and the cards of what is next and what is left to
 * do, each with only what the user may see; the upload panel of the
 * photos goes on the page.
 */
export function useHomeOverview(user: OverviewUser): {
  readonly greeting: string;
  readonly semesterName: string | undefined;
  readonly cards: readonly OverviewCard[];
  readonly uploadPanel: ReactElement;
} {
  const messages = useMessages(appMessages).home;
  const format = useFormat();
  const now = new Date();
  const today = isoDay(now);
  const own = useOwnMember(user.displayName);
  const semesters = useSemesters() ?? [];
  const [birthdayFilter, setBirthdayFilter] =
    useState<BirthdayKind>("milestones");
  const occurrences =
    useOccurrences(today, addDays(today, EVENTS_AHEAD_DAYS)) ?? [];
  const birthdays =
    useBirthdays(today, addDays(today, BIRTHDAYS_AHEAD_DAYS), birthdayFilter) ??
    [];
  const photos = usePhotosOverview(user.seesPhotos, usePhotosSemesters());
  const tasks = useTasks(user, photos);

  const cards: OverviewCard[] = [
    {
      kind: "events",
      id: "events",
      entries: occurrences.slice(0, MAX_EVENTS).map((occurrence) => ({
        ...dayBlock(occurrence.date, format),
        id: `${occurrence.eventId}|${occurrence.date}`,
        title: occurrence.title,
        href: `/app/events/${occurrence.slug}`,
        lines: [
          [
            occurrence.isAllDay
              ? messages.allDay
              : timeOf(occurrence.startsAt, format),
            occurrence.locationName,
          ]
            .filter((part) => part !== "")
            .join(" · "),
        ],
        isStruck: occurrence.isCancelled,
        badges: occurrence.isCancelled
          ? [{ label: messages.cancelled, tone: "danger" as const }]
          : [],
      })),
    },
  ];
  if (tasks.items.length > 0 || tasks.notices.length > 0) {
    cards.push({ kind: "tasks", id: "tasks", ...tasks });
  }
  cards.push({
    kind: "birthdays",
    id: "birthdays",
    entries: birthdays.slice(0, MAX_BIRTHDAYS).map((birthday) => ({
      ...dayBlock(birthday.date, format),
      id: `${birthday.memberId}|${birthday.date}`,
      title: birthday.name,
      href: profileHref(birthday.memberId),
      lines: [messages.turns(birthday.age)],
    })),
    filter: birthdayFilter,
    onFilterChange: (filter) =>
      setBirthdayFilter(filter === "all" ? "all" : "milestones"),
  });
  const album = photos.newest;
  if (album !== undefined) {
    cards.push({
      kind: "photos",
      id: "photos",
      album: {
        id: album.eventId,
        title: album.title,
        href: photosAlbumHref(album.eventId),
        coverUrls: album.previewUrls,
        badge: {
          label: messages.photoCount(album.photoCount),
          glyph: glyphs.images,
        },
        details: [format.date(new Date(`${album.firstDay}T00:00`), "long")],
      },
    });
  }

  return {
    greeting: greetingOf(now.getHours(), messages)(own.callName),
    semesterName: semesters.find((semester) => semester.startsOn <= today)
      ?.displayName,
    cards,
    uploadPanel: photos.uploadPanel,
  };
}

/**
 * What is left to do, from every source, each with only what the user
 * may act on: the server counts or refuses what they may not.
 */
function useTasks(
  user: OverviewUser,
  photos: ReturnType<typeof usePhotosOverview>,
): {
  readonly items: readonly TaskListItem[];
  readonly notices: readonly string[];
} {
  const messages = useMessages(appMessages).home;
  const format = useFormat();
  // The same query as the badge of the navigation.
  const requests = useOpenRequestCount(user.managesRegistrations) ?? 0;
  const semesters = useSemesterTasks(user.managesSemesters);
  // The server gives no personal tasks to those who may not act on them.
  const profile = useProfileTasks();
  const bierfamilie = useBierfamilieTasks();
  const semesterHref = (name: string) =>
    `/app/manage/semesters?q=${encodeURIComponent(name)}`;
  const sources: readonly (readonly TaskListItem[])[] = [
    requests > 0
      ? [
          {
            id: "requests",
            label: messages.requests,
            count: format.number(requests),
            action: { href: "/app/manage/registrations" },
          },
        ]
      : [],
    semesters.withoutChargen.map((semester) => ({
      id: `chargen-${semester.id}`,
      label: messages.enterChargen,
      detail: semester.displayName,
      action: { href: semesterHref(semester.displayName) },
    })),
    semesters.undischarged === undefined
      ? []
      : [
          {
            id: "discharge",
            label: messages.discharge,
            count: format.number(semesters.undischarged.count),
            detail: semesters.undischarged.semester.displayName,
            action: {
              href: semesterHref(semesters.undischarged.semester.displayName),
            },
          },
        ],
    photos.missingCount > 0
      ? [
          {
            id: "photos",
            label: messages.eventsWithoutPhotos,
            count: format.number(photos.missingCount),
            action: { onPress: photos.openUploadForMissing },
          },
        ]
      : [],
    profile.tasks.map((task) => profileTask(task, profile.confirm, messages)),
    bierfamilie.map((task) => ({
      id: task.kind,
      label: messages.leibburschMissing,
      action: { href: OWN_PROFILE },
    })),
  ];
  return {
    items: sources.flat(),
    notices: profile.hasFailed ? [messages.confirmFailed] : [],
  };
}

/**
 * A task of the own profile: what it lacks leads to the profile, an
 * address or the e-mail address to confirm is confirmed right here.
 */
function profileTask(
  task: MemberProfileTask,
  confirm: ReturnType<typeof useProfileTasks>["confirm"],
  messages: {
    addressMissing: string;
    photoMissing: string;
    contactMissing: string;
    confirmAddress: string;
    confirmEmail: string;
    confirm: string;
  },
): TaskListItem {
  switch (task.kind) {
    case "address-missing":
      return missing(task.kind, messages.addressMissing);
    case "photo-missing":
      return missing(task.kind, messages.photoMissing);
    case "contact-missing":
      return missing(task.kind, messages.contactMissing);
    case "confirm-address":
      return {
        id: `${task.kind}-${task.addressIndex}`,
        label: messages.confirmAddress,
        detail: task.addressLabel || undefined,
        action: { label: messages.confirm, onPress: () => confirm(task) },
      };
    case "confirm-email":
      return {
        id: task.kind,
        label: messages.confirmEmail,
        action: { label: messages.confirm, onPress: () => confirm(task) },
      };
  }
}

// ponytail: leads to the own profile, not into the section's editing;
// a deep link needs the profile page to open a section from its address.
function missing(id: string, label: string): TaskListItem {
  return { id, label, action: { href: OWN_PROFILE } };
}

/** "So., 20.12." split into the weekday and the day with its month. */
function dayBlock(
  day: string,
  format: Format,
): { readonly weekday: string; readonly day: string } {
  const [weekday = "", date = ""] = format
    .date(new Date(`${day}T00:00`), "weekday")
    .split(", ");
  return { weekday, day: date };
}

// ponytail: the time in the browser's time zone, not the instance's;
// pass the occurrences' time zone if members travel with their app.
function timeOf(startsAt: string, format: Format): string {
  return format.dateTime(new Date(startsAt), "short").split(", ")[1] ?? "";
}

function greetingOf(
  hour: number,
  messages: {
    morning: (name: string) => string;
    day: (name: string) => string;
    evening: (name: string) => string;
  },
): (name: string) => string {
  if (hour < 11) {
    return messages.morning;
  }
  return hour < 18 ? messages.day : messages.evening;
}
