import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * How binding an event is, such as hochoffiziell with the Kürzel ho.
 */
export type Obligation = {
  readonly id: string;
  readonly displayName: string;
  readonly abbreviation: string;
  readonly sortOrder: number;
};

/**
 * An event. Start and end are UTC timestamps, shown
 * and edited in timeZone, an IANA name such as Europe/Berlin. An all-day
 * event starts and ends at midnight of its first and last day there.
 */
export type CalendarEvent = {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly locationName: string;
  /** Empty for the house of the Verbindung. */
  readonly address: string;
  /** Empty for none. */
  readonly dressCode: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly timeZone: string;
  readonly isAllDay: boolean;
  readonly isPublic: boolean;
  readonly obligation: {
    readonly id: string;
    readonly displayName: string;
    readonly abbreviation: string;
  };
  readonly isCancelled: boolean;
  /** The last segment of the event's page address. */
  readonly slug: string;
};

/**
 * A new or changed event; id is null for a new one. For an all-day
 * event only the days of start and end in the time zone count.
 */
export type EventInput = {
  readonly id: string | null;
  readonly title: string;
  readonly description: string;
  readonly locationName: string;
  readonly address: string;
  readonly dressCode: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly isAllDay: boolean;
  readonly isPublic: boolean;
  readonly obligationId: string;
  readonly isCancelled: boolean;
};

/**
 * Days from a first day up to, but not including, a last one, both
 * YYYY-MM-DD in the instance time zone.
 */
export type DayRange = {
  readonly from: string;
  readonly to: string;
};

/**
 * Events with the instance's IANA time zone, in which they are shown
 * and edited.
 */
export type EventList = {
  readonly events: readonly CalendarEvent[];
  readonly timeZone: string;
};

/**
 * What everybody may know of an event; the Verbindlichkeit is null for
 * a caller who may not see internal events.
 */
export type VisibleEvent = {
  readonly eventId: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly locationName: string;
  /** Empty for the house of the Verbindung. */
  readonly address: string;
  /** Empty for none. */
  readonly dressCode: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly isAllDay: boolean;
  readonly isPublic: boolean;
  readonly isCancelled: boolean;
  readonly obligation: {
    readonly id: string;
    readonly displayName: string;
    readonly abbreviation: string;
  } | null;
};

/**
 * The date of an event; date is its first day, YYYY-MM-DD in the
 * instance time zone.
 */
export type Occurrence = VisibleEvent & { readonly date: string };

/**
 * The dates of a day range, the instance time zone, whether the caller
 * sees internal events, and the semesters that overlap the range.
 */
export type OccurrenceList = {
  readonly occurrences: readonly Occurrence[];
  readonly timeZone: string;
  readonly canSeeInternal: boolean;
  /** Whether the caller may create, change, and delete events. */
  readonly canManage: boolean;
  readonly semesters: readonly {
    readonly displayName: string;
    /** YYYY-MM-DD */
    readonly startsOn: string;
    /** YYYY-MM-DD, null for the newest semester, which is open. */
    readonly endsOn: string | null;
  }[];
  /** The first day of all events the caller sees, null without any. */
  readonly firstDay: string | null;
  /** The last day of all events the caller sees, null without any. */
  readonly lastDay: string | null;
};

/**
 * The page of an event: what the caller may know of it, with the time
 * zone to show it in.
 */
export type EventPage = VisibleEvent & {
  readonly timeZone: string;
};

/**
 * The calendar feeds to subscribe to. The personal feed URL holds a
 * secret that only its account may see.
 */
export type FeedLinks = {
  readonly publicFeedUrl: string;
  readonly personalFeedUrl: string;
};

/** Why the API refused a change. */
export type ChangeRefusal =
  | "title-missing"
  | "ends-before-start"
  | "in-use"
  | "refused";

/**
 * How a change ended: done, refused because of the reason named, or a
 * failure of the request.
 */
export type ChangeOutcome =
  | { readonly kind: "done" }
  | { readonly kind: ChangeRefusal }
  | RequestFailure;

/**
 * How saving ended: done with the ID of the saved one, or not done.
 */
export type SaveOutcome =
  | { readonly kind: "done"; readonly id: string }
  | { readonly kind: ChangeRefusal }
  | RequestFailure;
