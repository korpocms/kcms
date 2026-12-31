import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/** An organization of the register that hosts a Chargiertermin. */
export type Host = {
  readonly id: string;
  /** With type and city, such as KStV Askania-Burgundia Bonn. */
  readonly name: string;
};

/** A member who takes part in a Chargiertermin or could. */
export type Participant = {
  readonly memberId: string;
  readonly name: string;
};

/**
 * A Chargiertermin: a date of another Verbindung or an association on
 * which members chargieren (PRD 016). Times are UTC timestamps, to be
 * shown in timeZone; for an all-day one startsAt is midnight of its day.
 * Empty texts and a missing host stand for unknown.
 */
export type ChargierenDate = {
  readonly id: string;
  readonly slug: string;
  /** The day in timeZone, YYYY-MM-DD. */
  readonly date: string;
  readonly name: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly timeZone: string;
  readonly isAllDay: boolean;
  readonly location: string;
  readonly dressCode: string;
  readonly host: Host | null;
  readonly isCancelled: boolean;
  readonly participants: readonly Participant[];
  /** The member linked to the user's account. */
  readonly ownMemberId: string | null;
  readonly canManage: boolean;
};

/** A Chargiertermin as the page of its host lists it. */
export type Visit = {
  readonly id: string;
  readonly slug: string;
  /** The day in the time zone of the installation, YYYY-MM-DD. */
  readonly date: string;
  readonly name: string;
  readonly isCancelled: boolean;
  readonly participantCount: number;
};

/** Every Chargiertermin of a host, newest first. */
export type Visits = {
  readonly timeZone: string;
  readonly visits: readonly Visit[];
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
 * A Chargiertermin in a list, with how many members take part instead of
 * who. Its times are as in ChargierenDate.
 */
export type ListedDate = {
  readonly id: string;
  readonly slug: string;
  /** The day in the time zone of the list, YYYY-MM-DD. */
  readonly date: string;
  readonly name: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly isAllDay: boolean;
  readonly location: string;
  readonly dressCode: string;
  readonly host: Host | null;
  readonly isCancelled: boolean;
  readonly participantCount: number;
  /** Whether the member linked to the user's account takes part. */
  readonly isParticipant: boolean;
};

/** The Chargiertermine of a range of days, by start. */
export type DateList = {
  readonly dates: readonly ListedDate[];
  readonly timeZone: string;
  /** The day of the first of all Chargiertermine, null without any. */
  readonly firstDay: string | null;
  /** The day of the last of all Chargiertermine, null without any. */
  readonly lastDay: string | null;
  readonly canManage: boolean;
};

/** Every field of a Chargiertermin as it is saved. */
export type DateInput = {
  readonly name: string;
  readonly startsAt: string;
  readonly isAllDay: boolean;
  readonly location: string;
  readonly dressCode: string;
  readonly hostId: string | null;
  readonly isCancelled: boolean;
};

/** The hosts and members a Chargiertermin can be given, by name. */
export type Choices = {
  readonly hosts: readonly Host[];
  readonly members: readonly Participant[];
};

/** Why a Chargiertermin was not saved. */
export type SaveRefusal = "unknown-date" | "name-missing" | "unknown-host";

/** How saving a Chargiertermin ended. */
export type SaveOutcome =
  | { readonly kind: "saved"; readonly date: ChargierenDate }
  | { readonly kind: SaveRefusal }
  | RequestFailure;

/**
 * Why who takes part in a Chargiertermin was not changed. Not "cancelled",
 * which is an aborted request and never reported.
 */
export type ParticipationRefusal =
  | "unknown-date"
  | "no-member"
  | "unknown-member"
  | "date-cancelled";

/** How changing who takes part in a Chargiertermin ended. */
export type ParticipationOutcome =
  | { readonly kind: "changed"; readonly date: ChargierenDate }
  | { readonly kind: ParticipationRefusal }
  | RequestFailure;

/** How deleting a Chargiertermin ended. */
export type DeleteOutcome =
  | { readonly kind: "deleted" }
  | { readonly kind: "unknown-date" }
  | RequestFailure;
