import { glyphs } from "../../design-system/icons/glyphs.ts";
import type { AgendaEntry } from "../../design-system/organisms/agenda/org-agenda.tsx";
import type { CoverGridCard } from "../../design-system/organisms/cover-grid/org-cover-grid.tsx";
import type { TaskListItem } from "../../design-system/organisms/task-list/org-task-list.tsx";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { type ReactElement, useEffect } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { type Format, useFormat } from "../../core/i18n/public-api/format";
import { useBirthdays } from "../../features/birthdays/presentation/entry/use-birthdays";
import {
  type OwnDateEntry,
  useOwnDates,
} from "../../features/chargieren/presentation/entry/use-own-dates";
import { useOccurrences } from "../../features/events/presentation/entry/use-occurrences";
import { useBierfamilieTasks } from "../../features/bierfamilie/presentation/entry/use-bierfamilie-tasks";
import { useOwnMember } from "../../features/members/presentation/entry/own-member";
import { useProfileTasks } from "../../features/members/presentation/entry/use-profile-tasks";
import { useUpdatesAttention } from "../../features/packages/presentation/entry/use-updates-attention";
import { usePhotosOverview } from "../../features/photos/presentation/entry/use-photos-overview";
import { useOpenRequestCount } from "../../features/registration/presentation/entry/open-requests-count";
import {
  type JubileesState,
  useJubilees,
} from "../../features/semesters/presentation/entry/use-jubilees";
import { useSemesterTasks } from "../../features/semesters/presentation/entry/use-semester-tasks";
import { useSemesters } from "../../features/semesters/presentation/entry/use-semesters";
import { type ComingDate, comingDates } from "./home-dates";
import { taskItemsOf } from "./home-tasks";
import { appMessages } from "./messages/app-messages";
import { photosAlbumHref } from "./photos-route";
import { addDays, isoDay } from "./use-home-timeline";
import { usePhotosSemesters } from "./use-photos-semesters";

const EVENTS_AHEAD_DAYS = 90;
const BIRTHDAYS_AHEAD_DAYS = 60;
/** As many entries as every card of the overview shows at the same height. */
export const CARD_ENTRIES = 4;
const TIMELINE = "zeitstrahl";
const ALL_BIRTHDAYS = "alle";
const HOME = "/app/";

/** The cards whose entries all open in a panel, by their name in the address. */
const PANELS = {
  aufgaben: "tasks",
  geburtstage: "birthdays",
  jubilaeen: "jubilees",
} as const satisfies Record<string, PanelCard["kind"]>;

type PanelName = keyof typeof PANELS;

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
  readonly seesChargieren: boolean;
  readonly seesPhotos: boolean;
  readonly managesPhotos: boolean;
  readonly managesRegistrations: boolean;
  readonly managesSemesters: boolean;
  readonly managesUpdates: boolean;
};

/**
 * The views of the start page: the overview of what is next, the
 * default, or the timeline.
 */
export type HomeView = "overview" | "timeline";

/**
 * The start page's address search: ?ansicht=zeitstrahl for the timeline,
 * ?geburtstage=alle for all birthdays instead of the milestones,
 * ?alle=aufgaben, geburtstage, or jubilaeen for the panel with all
 * entries of that card, and ?semester=, ?veranstaltung=,
 * ?chargiertermin=, or ?person= for the panel of the semester, event,
 * Chargiertermin, or person an entry opens.
 */
export type HomeSearch = {
  readonly ansicht?: typeof TIMELINE;
  readonly geburtstage?: typeof ALL_BIRTHDAYS;
  readonly alle?: PanelName;
} & RecordSearch;

/** The record an entry of the overview opens in a panel, by its ID or slug. */
type RecordSearch = {
  readonly semester?: string;
  readonly veranstaltung?: string;
  readonly chargiertermin?: string;
  readonly person?: string;
};

/**
 * The records open in a panel of the overview, at most one at a time,
 * and the action that closes it.
 */
export type OverviewRecords = {
  readonly semesterId: string | undefined;
  readonly eventSlug: string | undefined;
  readonly chargierenSlug: string | undefined;
  readonly memberId: string | undefined;
  readonly onClose: () => void;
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
    ...(isPanelName(search.alle) ? { alle: search.alle } : {}),
    ...recordOf(search, "semester"),
    ...recordOf(search, "veranstaltung"),
    ...recordOf(search, "chargiertermin"),
    ...recordOf(search, "person"),
  };
}

function recordOf(
  search: Record<string, unknown>,
  key: keyof RecordSearch,
): RecordSearch {
  const value = search[key];
  return typeof value === "string" && value !== "" ? { [key]: value } : {};
}

function isPanelName(value: unknown): value is PanelName {
  return typeof value === "string" && Object.hasOwn(PANELS, value);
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
 * A semester's Semesterjubiläen in their card: its name and its members,
 * who may be none.
 */
export type JubileeSection = {
  readonly id: string;
  readonly title: string;
  readonly entries: readonly AgendaEntry[];
};

/**
 * A card of the overview, with all of its entries; the card shows the
 * first CARD_ENTRIES of them. showAll leads to all of them: the page of
 * the events or the photos, or a panel for the others, which have no
 * page, when they have more. Cards with nothing to show are left out,
 * except the next events and the birthdays, which say so; a card that
 * failed to load says so in its notices.
 */
export type OverviewCard = (
  | {
      readonly kind: "events";
      readonly id: string;
      readonly entries: readonly AgendaEntry[];
      readonly notices: readonly string[];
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
      readonly sections: readonly JubileeSection[];
      readonly notices: readonly string[];
    }
  | {
      readonly kind: "photos";
      readonly id: string;
      readonly album: CoverGridCard;
    }
) & {
  readonly showAll?: {
    readonly label: string;
    readonly accessibleLabel: string;
    readonly href: string;
  };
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

type Messages = (typeof appMessages)["de-DE"]["home"];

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
  readonly records: OverviewRecords;
} {
  const messages = useMessages(appMessages).home;
  const format = useFormat();
  const now = new Date();
  const today = isoDay(now);
  const own = useOwnMember(user.displayName);
  const semesters = useSemesters() ?? [];
  const navigate = useNavigate();
  const search: HomeSearch = useSearch({ strict: false });
  const birthdayFilter: BirthdayKind =
    search.geburtstage === ALL_BIRTHDAYS ? "all" : "milestones";
  const occurrences =
    useOccurrences(today, addDays(today, EVENTS_AHEAD_DAYS)) ?? [];
  const ownDates = useOwnDates(
    user.seesChargieren
      ? {
          // It may still be yesterday in the instance's time zone.
          from: addDays(today, -1),
          to: addDays(today, EVENTS_AHEAD_DAYS),
        }
      : null,
  );
  const birthdays =
    useBirthdays(today, addDays(today, BIRTHDAYS_AHEAD_DAYS), birthdayFilter) ??
    [];
  const photos = usePhotosOverview(user.seesPhotos, usePhotosSemesters());
  // An entry opens its record in place of any other panel.
  const recordHref = (record: RecordSearch): string =>
    homeHref({
      ...search,
      alle: undefined,
      semester: undefined,
      veranstaltung: undefined,
      chargiertermin: undefined,
      person: undefined,
      ...record,
    });
  const personHref = (memberId: string) => recordHref({ person: memberId });
  const tasks = useTasks(user, photos, (semesterId) =>
    recordHref({ semester: semesterId }),
  );
  const jubilees = jubileesCard(useJubilees(), messages, personHref);

  const cards: OverviewCard[] = [
    {
      kind: "events",
      id: "events",
      entries: comingDates(occurrences, ownDates.dates).map((coming) =>
        comingEntry(coming, recordHref, messages, format),
      ),
      notices: ownDates.hasFailed ? [messages.ownDatesFailed] : [],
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
      href: personHref(birthday.memberId),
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
  if (jubilees !== undefined) {
    cards.push(jubilees);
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
        cover: { kind: "pictures", urls: album.previewUrls },
        badge: {
          label: messages.photoCount(album.photoCount),
          glyph: glyphs.images,
        },
        details: [format.date(new Date(`${album.firstDay}T00:00`), "long")],
      },
    });
  }

  const shown: readonly OverviewCard[] = cards.map((card) => ({
    ...card,
    showAll: showAllOf(card, search, messages),
  }));
  const openKind = search.alle === undefined ? undefined : PANELS[search.alle];
  const open = shown.find((card): card is PanelCard => card.kind === openKind);
  const closePanel = (replace: boolean) =>
    void navigate({
      to: "/",
      search: (previous) => ({ ...previous, alle: undefined }),
      replace,
    });
  // A panel whose card is gone, such as once every task is done, closes
  // for good, so it never opens again by itself when the card returns.
  // ponytail: also drops a panel from a reloaded address while its card
  // loads; keep it until the card settles if such links get shared.
  const isOrphaned = openKind !== undefined && open === undefined;
  useEffect(() => {
    if (isOrphaned) {
      closePanel(true);
    }
  });

  return {
    greeting: greetingOf(now.getHours(), messages)(own.callName),
    semesterName: semesters.find((semester) => semester.startsOn <= today)
      ?.displayName,
    cards: shown,
    panel:
      open === undefined
        ? { kind: "closed" }
        : { kind: "open", card: open, onClose: () => closePanel(false) },
    uploadPanel: photos.uploadPanel,
    records: {
      semesterId: user.managesSemesters ? search.semester : undefined,
      eventSlug: search.veranstaltung,
      // Never beside an event, also in an address someone typed.
      chargierenSlug:
        user.seesChargieren && search.veranstaltung === undefined
          ? search.chargiertermin
          : undefined,
      memberId: search.person,
      onClose: () =>
        void navigate({
          to: "/",
          search: (previous) => ({
            ...previous,
            semester: undefined,
            veranstaltung: undefined,
            chargiertermin: undefined,
            person: undefined,
          }),
        }),
    },
  };
}

/**
 * Where a card's "Alle anzeigen" leads: the page of the events or the
 * photos, or the panel of a card with more entries than it shows.
 */
function showAllOf(
  card: OverviewCard,
  search: HomeSearch,
  messages: Messages,
): OverviewCard["showAll"] {
  const to = (href: string) => ({
    label: messages.seeAll,
    accessibleLabel: messages.seeAllOf(titleOf(card, messages)),
    href,
  });
  const panel = (name: PanelName, count: number) =>
    count > CARD_ENTRIES ? to(homeHref({ ...search, alle: name })) : undefined;
  switch (card.kind) {
    case "events":
      return to("/app/events");
    case "photos":
      return to("/app/fotos");
    case "tasks":
      return panel("aufgaben", card.items.length);
    case "birthdays":
      return panel("geburtstage", card.entries.length);
    case "jubilees":
      return card.sections.some(
        (section) =>
          section.entries.length > sectionShare(card.sections.length),
      )
        ? to(homeHref({ ...search, alle: "jubilaeen" }))
        : undefined;
  }
}

/** The title of a card, also of its panel. */
export function titleOf(card: OverviewCard, messages: Messages): string {
  switch (card.kind) {
    case "events":
      return messages.nextEvents;
    case "tasks":
      return messages.tasks;
    case "birthdays":
      return messages.birthdays;
    case "jubilees":
      return messages.jubilees;
    case "photos":
      return messages.newPhotos;
  }
}

/**
 * How many entries each of count sections of a card shows, so together
 * they fill as much as one list of CARD_ENTRIES.
 */
function sectionShare(count: number): number {
  return Math.max(1, Math.floor(CARD_ENTRIES / Math.max(1, count)));
}

/**
 * How many entries each of count sections shows: its share in a card,
 * which shows limit entries, or all in a panel, without limit.
 */
export function sectionLimit(
  limit: number | undefined,
  count: number,
): number | undefined {
  return limit === undefined ? undefined : sectionShare(count);
}

function homeHref(search: HomeSearch): string {
  const params = new URLSearchParams(
    Object.entries(search).flatMap(([key, value]) =>
      value === undefined ? [] : [[key, value]],
    ),
  ).toString();
  return params === "" ? HOME : `${HOME}?${params}`;
}

/**
 * The card of the Semesterjubiläen: a section per semester, which says
 * so when it has none, or a notice when they failed to load; none while
 * they load or when no semester has any.
 */
function jubileesCard(
  state: JubileesState,
  messages: Messages,
  personHref: (memberId: string) => string,
): Extract<OverviewCard, { kind: "jubilees" }> | undefined {
  switch (state.kind) {
    case "loading":
      return undefined;
    case "failed":
      return {
        kind: "jubilees",
        id: "jubilees",
        sections: [],
        notices: [messages.jubileesFailed],
      };
    case "loaded":
      return state.semesters.some((semester) => semester.members.length > 0)
        ? {
            kind: "jubilees",
            id: "jubilees",
            sections: state.semesters.map((semester) => ({
              id: semester.semester.startsOn,
              title: semester.semester.displayName,
              entries: semester.members.map((member) => ({
                id: member.memberId,
                weekday: messages.semesters,
                day: `${member.semesterCount}.`,
                title: member.name,
                href: personHref(member.memberId),
                lines: [],
              })),
            })),
            notices: [],
          }
        : undefined;
  }
}

/**
 * What is left to do, from every source, each with only what the user
 * may act on: the server counts or refuses what they may not.
 */
function useTasks(
  user: OverviewUser,
  photos: ReturnType<typeof usePhotosOverview>,
  semesterHref: (semesterId: string) => string,
): {
  readonly items: readonly TaskListItem[];
  readonly notices: readonly string[];
} {
  const messages = useMessages(appMessages).home;
  const format = useFormat();
  // The same queries as the badges of the navigation.
  const requests = useOpenRequestCount(user.managesRegistrations) ?? 0;
  const update = useUpdatesAttention(user.managesUpdates);
  const semesters = useSemesterTasks(user.managesSemesters);
  // The server gives no personal tasks to those who may not act on them.
  const profile = useProfileTasks();
  const bierfamilie = useBierfamilieTasks();
  return {
    items: taskItemsOf(
      {
        requests,
        semesters,
        // Uploaders get the count too; the task is for those who manage.
        missingPhotos: user.managesPhotos ? photos.missingCount : 0,
        update,
        profile: profile.tasks,
        bierfamilie,
      },
      {
        openUploadForMissing: photos.openUploadForMissing,
        confirm: profile.confirm,
        semesterHref,
      },
      messages,
      (value) => format.number(value),
    ),
    notices: profile.hasFailed ? [messages.confirmFailed] : [],
  };
}

type Occurrence = NonNullable<ReturnType<typeof useOccurrences>>[number];

/**
 * An event or an own Chargiertermin in the card of the next dates; the
 * Chargiertermin stays quiet behind the events and says that the user
 * takes part, unless it is cancelled.
 */
function comingEntry(
  coming: ComingDate<Occurrence, OwnDateEntry>,
  recordHref: (record: RecordSearch) => string,
  messages: Messages,
  format: Format,
): AgendaEntry {
  const { date } = coming;
  const entry = {
    ...dayBlock(date.date, format),
    title: date.title,
    lines: [
      [
        date.isAllDay ? messages.allDay : timeOf(date.startsAt, format),
        date.locationName,
      ]
        .filter((part) => part !== "")
        .join(" · "),
    ],
    isStruck: date.isCancelled,
  };
  const cancelled = { label: messages.cancelled, tone: "danger" as const };
  switch (coming.kind) {
    case "event":
      return {
        ...entry,
        id: `${coming.date.eventId}|${date.date}`,
        href: recordHref({ veranstaltung: coming.date.slug }),
        badges: date.isCancelled ? [cancelled] : [],
      };
    case "own":
      return {
        ...entry,
        id: coming.date.id,
        href: recordHref({ chargiertermin: coming.date.slug }),
        badges: [date.isCancelled ? cancelled : coming.date.badge],
        isQuiet: true,
      };
  }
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
