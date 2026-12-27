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
import { useSemesterJubilees } from "./use-semester-jubilees";

const EVENTS_AHEAD_DAYS = 90;
const BIRTHDAYS_AHEAD_DAYS = 60;
/** As many entries as every card of the overview shows at the same height. */
export const CARD_ENTRIES = 4;
const TIMELINE = "zeitstrahl";
const ALL_BIRTHDAYS = "alle";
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
  readonly managesPhotos: boolean;
  readonly managesRegistrations: boolean;
  readonly managesSemesters: boolean;
};

/**
 * The views of the start page: the overview of what is next, the
 * default, or the timeline.
 */
export type HomeView = "overview" | "timeline";

/**
 * The start page's address search: ?ansicht=zeitstrahl for the timeline,
 * ?geburtstage=alle for all birthdays instead of the milestones.
 */
export type HomeSearch = {
  readonly ansicht?: typeof TIMELINE;
  readonly geburtstage?: typeof ALL_BIRTHDAYS;
};

/** Reads the start page's search from the address; anything else is the default. */
export function validateHomeSearch(
  search: Record<string, unknown>,
): HomeSearch {
  return {
    ...(search.ansicht === TIMELINE ? { ansicht: TIMELINE } : {}),
    ...(search.geburtstage === ALL_BIRTHDAYS
      ? { geburtstage: ALL_BIRTHDAYS }
      : {}),
  };
}

/** The view of the start page in the address, and the switch between them. */
export function useHomeView(): {
  readonly view: HomeView;
  readonly onViewChange: (view: string) => void;
} {
  const navigate = useNavigate();
  const ansicht = useSearch({ strict: false }).ansicht;
  return {
    view: ansicht === TIMELINE ? "timeline" : "overview",
    onViewChange: (view) => {
      void navigate({
        to: "/",
        search: (previous) => ({
          ...previous,
          ansicht: view === "timeline" ? TIMELINE : undefined,
        }),
      });
    },
  };
}

/**
 * A card of the overview, with all of its entries; the card shows the
 * first CARD_ENTRIES of them. showAll opens all of them: the page of the
 * events or the photos, or a panel for the others, which have no page,
 * when they have more. Cards with nothing to show are left out, except
 * the next events and the birthdays, which say so.
 */
export type OverviewCard = (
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
      readonly onFilterChange: (filter: BirthdayKind) => void;
    }
  | {
      readonly kind: "jubilees";
      readonly id: string;
      readonly entries: readonly AgendaEntry[];
    }
  | {
      readonly kind: "photos";
      readonly id: string;
      readonly album: CoverGridCard;
    }
) & {
  readonly showAll?: { readonly label: string; readonly onPress: () => void };
};

/** A card of the overview whose entries all open in a panel. */
export type PanelCard = Extract<
  OverviewCard,
  { kind: "tasks" | "birthdays" | "jubilees" }
>;

/** The panel with all entries of a card, or none. */
export type OverviewPanel =
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly card: PanelCard;
      readonly onClose: () => void;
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
  readonly panel: OverviewPanel;
  readonly uploadPanel: ReactElement;
} {
  const messages = useMessages(appMessages).home;
  const format = useFormat();
  const now = new Date();
  const today = isoDay(now);
  const own = useOwnMember(user.displayName);
  const semesters = useSemesters() ?? [];
  const navigate = useNavigate();
  const birthdayFilter: BirthdayKind =
    useSearch({ strict: false }).geburtstage === ALL_BIRTHDAYS
      ? "all"
      : "milestones";
  const occurrences =
    useOccurrences(today, addDays(today, EVENTS_AHEAD_DAYS)) ?? [];
  const birthdays =
    useBirthdays(today, addDays(today, BIRTHDAYS_AHEAD_DAYS), birthdayFilter) ??
    [];
  const photos = usePhotosOverview(user.seesPhotos, usePhotosSemesters());
  const tasks = useTasks(user, photos);
  const jubilees = useSemesterJubilees() ?? [];
  const [openKind, setOpenKind] = useState<PanelCard["kind"] | null>(null);

  const cards: OverviewCard[] = [
    {
      kind: "events",
      id: "events",
      entries: occurrences.map((occurrence) => ({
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
    entries: birthdays.map((birthday) => ({
      ...dayBlock(birthday.date, format),
      id: `${birthday.memberId}|${birthday.date}`,
      title: birthday.name,
      href: profileHref(birthday.memberId),
      lines: [messages.turns(birthday.age)],
    })),
    filter: birthdayFilter,
    onFilterChange: (filter) => {
      void navigate({
        to: "/",
        search: (previous) => ({
          ...previous,
          geburtstage: filter === "all" ? ALL_BIRTHDAYS : undefined,
        }),
      });
    },
  });
  if (jubilees.length > 0) {
    cards.push({
      kind: "jubilees",
      id: "jubilees",
      entries: jubilees.map((jubilee) => ({
        id: `${jubilee.memberId}|${jubilee.semesterCount}`,
        weekday: messages.semesters,
        day: `${jubilee.semesterCount}.`,
        title: jubilee.name,
        href: profileHref(jubilee.memberId),
        lines: [
          messages.jubilee(
            format.number(jubilee.semesterCount),
            jubilee.semesterName,
          ),
        ],
      })),
    });
  }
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

  const showAll = (onPress: () => void) => ({
    label: messages.seeAll,
    onPress,
  });
  const showAllOf = (card: OverviewCard) => {
    switch (card.kind) {
      case "events":
        return showAll(() => void navigate({ to: "/events" }));
      case "photos":
        return showAll(() => void navigate({ to: "/fotos" }));
      case "tasks":
        return card.items.length > CARD_ENTRIES
          ? showAll(() => setOpenKind(card.kind))
          : undefined;
      case "birthdays":
      case "jubilees":
        return card.entries.length > CARD_ENTRIES
          ? showAll(() => setOpenKind(card.kind))
          : undefined;
    }
  };
  const shown: readonly OverviewCard[] = cards.map((card) => ({
    ...card,
    showAll: showAllOf(card),
  }));
  const open = shown.find((card): card is PanelCard => card.kind === openKind);

  return {
    greeting: greetingOf(now.getHours(), messages)(own.callName),
    semesterName: semesters.find((semester) => semester.startsOn <= today)
      ?.displayName,
    cards: shown,
    panel:
      open === undefined
        ? { kind: "closed" }
        : { kind: "open", card: open, onClose: () => setOpenKind(null) },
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
            glyph: glyphs.userPlus,
            label: messages.requests,
            count: {
              value: requests,
              label: messages.requestCount(format.number(requests)),
            },
            action: { href: "/app/manage/registrations" },
          },
        ]
      : [],
    semesters.withoutChargen.map((semester) => ({
      id: `chargen-${semester.id}`,
      glyph: glyphs.briefcase,
      label: messages.enterChargen,
      detail: semester.displayName,
      action: { href: semesterHref(semester.displayName) },
    })),
    semesters.undischarged === undefined
      ? []
      : [
          {
            id: "discharge",
            glyph: glyphs.check,
            label: messages.discharge,
            count: {
              value: semesters.undischarged.count,
              label: messages.dischargeCount(
                format.number(semesters.undischarged.count),
              ),
            },
            detail: semesters.undischarged.semester.displayName,
            action: {
              href: semesterHref(semesters.undischarged.semester.displayName),
            },
          },
        ],
    user.managesPhotos && photos.missingCount > 0
      ? [
          {
            id: "photos",
            glyph: glyphs.images,
            label: messages.eventsWithoutPhotos,
            count: {
              value: photos.missingCount,
              label: messages.photosCount(format.number(photos.missingCount)),
            },
            action: { onPress: photos.openUploadForMissing },
          },
        ]
      : [],
    profile.tasks.map((task) => profileTask(task, profile.confirm, messages)),
    bierfamilie.map((task) => ({
      id: task.kind,
      glyph: glyphs.people,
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
      return missing(task.kind, glyphs.mapPin, messages.addressMissing);
    case "photo-missing":
      return missing(task.kind, glyphs.camera, messages.photoMissing);
    case "contact-missing":
      return missing(task.kind, glyphs.phone, messages.contactMissing);
    case "confirm-address":
      return {
        id: `${task.kind}-${task.addressIndex}`,
        glyph: glyphs.mapPinHouse,
        label: messages.confirmAddress,
        detail: task.addressLabel || undefined,
        action: { label: messages.confirm, onPress: () => confirm(task) },
      };
    case "confirm-email":
      return {
        id: task.kind,
        glyph: glyphs.mailCheck,
        label: messages.confirmEmail,
        action: { label: messages.confirm, onPress: () => confirm(task) },
      };
  }
}

// ponytail: leads to the own profile, not into the section's editing;
// a deep link needs the profile page to open a section from its address.
function missing(
  id: string,
  glyph: TaskListItem["glyph"],
  label: string,
): TaskListItem {
  return { id, glyph, label, action: { href: OWN_PROFILE } };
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
