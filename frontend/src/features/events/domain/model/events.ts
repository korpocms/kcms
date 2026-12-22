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
 * How an event repeats: every interval days, weeks, or months until a
 * day, YYYY-MM-DD in the event's time zone.
 */
export type Recurrence = {
  readonly frequency: "daily" | "weekly" | "monthly";
  readonly interval: number;
  readonly until: string;
};

/**
 * An event, or a whole series. Start and end are UTC timestamps, shown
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
  readonly recurrence: Recurrence | null;
  /** Days of the series that are skipped, YYYY-MM-DD, ascending. */
  readonly skippedDates: readonly string[];
  /** Days of the series that are cancelled but still shown, YYYY-MM-DD, ascending. */
  readonly cancelledDates: readonly string[];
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
  readonly recurrence: Recurrence | null;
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
 * One date of an event, a repetition expanded; date is its day,
 * YYYY-MM-DD in the instance time zone.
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
    /** YYYY-MM-DD */
    readonly endsOn: string;
  }[];
  /** The first day of all events the caller sees, null without any. */
  readonly firstDay: string | null;
  /** The last day of all events the caller sees, null without any. */
  readonly lastDay: string | null;
};

/**
 * The page of an event: what the caller may know of it, how it repeats,
 * and its next dates from today on.
 */
export type EventPage = VisibleEvent & {
  readonly timeZone: string;
  readonly recurrence: Recurrence | null;
  readonly skippedDates: readonly string[];
  readonly cancelledDates: readonly string[];
  readonly nextOccurrences: readonly {
    readonly date: string;
    readonly startsAt: string;
    readonly endsAt: string;
    /** Cancelled by itself or with the whole series. */
    readonly cancelled: boolean;
  }[];
};

/**
 * The calendar feeds to subscribe to. The personal feed URL holds a
 * secret that only its account may see.
 */
export type FeedLinks = {
  readonly publicFeedUrl: string;
  readonly personalFeedUrl: string;
};

/**
 * How a change ended: done, or refused because of the reason named.
 */
export type ChangeOutcome =
  | "done"
  | "title-missing"
  | "ends-before-start"
  | "invalid-recurrence"
  | "outside-series"
  | "in-use"
  | "refused";

/**
 * How saving ended: done with the ID of the saved one, or not done.
 */
export type SaveOutcome =
  | { readonly outcome: "done"; readonly id: string }
  | { readonly outcome: Exclude<ChangeOutcome, "done"> };
