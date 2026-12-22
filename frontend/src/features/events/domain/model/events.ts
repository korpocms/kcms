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
 * The semesters to filter events by, newest first, and the one that
 * includes today.
 */
export type EventSemesters = {
  readonly semesters: readonly {
    readonly id: string;
    readonly displayName: string;
  }[];
  readonly currentSemesterId: string | null;
  /** The instance's IANA time zone, in which new events are entered. */
  readonly timeZone: string;
};

/**
 * The calendar feeds to subscribe to. The personal feed URL holds a
 * secret, so it is known only right after it was created.
 */
export type FeedLinks = {
  readonly publicFeedUrl: string;
  readonly personalFeedUrl: string | null;
  /** When the current personal feed URL was created, or null if there is none. */
  readonly personalFeedSince: string | null;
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
