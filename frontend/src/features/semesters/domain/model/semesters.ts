import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * A semester from its first to its last day, both YYYY-MM-DD. It lasts
 * until the next semester starts; the newest one is open and has no end.
 */
export type Semester = {
  readonly id: string;
  readonly displayName: string;
  readonly startsOn: string;
  readonly endsOn: string | null;
};

/**
 * A member holds a position in a semester. The name is empty if the
 * member is gone.
 */
export type Assignment = {
  readonly positionId: string;
  readonly memberId: string;
  readonly memberName: string;
  /** Whether the Convent discharged this Charge; null while undecided and for an Amt. */
  readonly isDischarged: boolean | null;
  /** Whether the caller may decide this or take the decision back. */
  readonly canDischarge: boolean;
};

/**
 * A semester with who holds which position.
 */
export type SemesterWithAssignments = {
  readonly semester: Semester;
  readonly assignments: readonly Assignment[];
};

/**
 * A position members can hold in a semester.
 */
export type Position = {
  readonly id: string;
  readonly displayName: string;
  readonly sortOrder: number;
  /** Written behind a holder's name, such as "x" for Senior. */
  readonly abbreviation: string | null;
  /** A Charge is discharged by the Convent; any other position is an Amt. */
  readonly isCharge: boolean;
  /** An archived position can no longer be assigned; its holders stay. */
  readonly isArchived: boolean;
};

/**
 * A position a member held in a semester, which is current when it
 * includes today.
 */
export type MemberPosition = {
  readonly semesterName: string;
  readonly startsOn: string;
  /** Null while the semester is the newest, which is open. */
  readonly endsOn: string | null;
  readonly positionId: string;
  readonly positionName: string;
  /** The Kürzel of a Charge, such as "x"; null for an Amt. */
  readonly abbreviation: string | null;
  readonly isCharge: boolean;
  /** Null while the Convent has not decided. */
  readonly isDischarged: boolean | null;
  readonly isCurrent: boolean;
};

/**
 * The members who complete a round number of semesters, the fifth and every tenth,
 * in a semester that starts on a day YYYY-MM-DD; the highest count first.
 */
export type SemesterJubilees = {
  readonly semester: {
    readonly displayName: string;
    readonly startsOn: string;
  };
  readonly members: readonly {
    readonly memberId: string;
    readonly name: string;
    readonly semesterCount: number;
  }[];
};

/**
 * A member that can hold a position.
 */
export type MemberChoice = {
  readonly id: string;
  readonly name: string;
};

/**
 * Why the API refused a change: another semester starts on the same day,
 * nobody decides about their own Charge, or another reason.
 */
export type ChangeRefusal = "start-taken" | "own-charge" | "refused";

/** How a change ended: done, refused, or a failure of the request. */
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

/**
 * The settings of the semesters.
 */
export type SemestersSettings = {
  /**
   * The days around the turn of the semester in which outgoing and
   * incoming office holders both keep the permissions of their position.
   */
  readonly handoverDays: number;
};

/**
 * How saving the settings ended: saved, the backend refused the
 * handover period, or a failure of the request.
 */
export type SettingsSaveOutcome =
  | { readonly kind: "saved" }
  | { readonly kind: "rejected" }
  | RequestFailure;

/**
 * A part of a name that matched the words of a search, from start up to,
 * not including, end, in UTF-16 code units.
 */
export type MatchedPart = readonly [start: number, end: number];

/** An inclusive range of days as YYYY-MM-DD; a missing end is open. */
export type DayRange = { readonly from?: string; readonly to?: string };

/**
 * A filter by name, such as mitglied:Weber: it holds when any of the
 * values matches, or, if negated, none.
 */
export type NameFilter = {
  readonly values: readonly string[];
  readonly negated: boolean;
};

/**
 * A search of the semesters (PRD 011): every word and phrase must occur
 * in the name, no excluded one may, the start lies in every range of
 * starts and the end in every range of ends.
 */
export type SemesterSearch = {
  readonly words: readonly string[];
  readonly phrases: readonly string[];
  readonly excluded: readonly string[];
  readonly starts: readonly DayRange[];
  readonly ends: readonly DayRange[];
  readonly sort: {
    readonly field: "relevance" | "start";
    readonly direction: "asc" | "desc";
  };
  readonly offset: number;
  readonly limit: number;
};

/**
 * A semester found, with the parts of its name that matched; guessed
 * when the name only resembles the words in spelling or sound.
 */
export type FoundSemester = Semester & {
  readonly highlights: readonly MatchedPart[];
  readonly guessed: boolean;
};

/** One page of the semesters found, and how many were found in all. */
export type SemesterPage = {
  readonly semesters: readonly FoundSemester[];
  readonly total: number;
};

/** Whether a Charge is discharged, not discharged, or not decided yet. */
export type DischargeState = "yes" | "no" | "open";

/**
 * A search of who held which position (PRD 011). kinds limits it to
 * Chargen or Ämter, both when empty; discharged to Chargen discharged
 * (yes), not discharged (no) or undecided (open), any when empty.
 */
export type AssignmentSearch = {
  readonly words: readonly string[];
  readonly phrases: readonly string[];
  readonly excluded: readonly string[];
  readonly members: readonly NameFilter[];
  readonly semesters: readonly NameFilter[];
  readonly positions: readonly NameFilter[];
  readonly kinds: readonly ("charge" | "office")[];
  readonly discharged: readonly DischargeState[];
  readonly starts: readonly DayRange[];
  readonly sort: {
    readonly field: "relevance" | "semester" | "position" | "member";
    readonly direction: "asc" | "desc";
  };
  readonly offset: number;
  readonly limit: number;
};

/**
 * A member held a position in a semester, as found, with the parts of
 * each name that matched; guessed when the names only resemble the
 * words in spelling or sound. The member's name is empty if they are
 * gone.
 */
export type FoundAssignment = {
  readonly semesterId: string;
  readonly semesterName: string;
  readonly startsOn: string;
  readonly positionId: string;
  readonly positionName: string;
  /** The Kürzel of a Charge; null for an Amt. */
  readonly abbreviation: string | null;
  readonly isCharge: boolean;
  readonly memberId: string;
  readonly memberName: string;
  /** Null while the Convent has not decided. */
  readonly isDischarged: boolean | null;
  readonly guessed: boolean;
  readonly highlights: {
    readonly positionName: readonly MatchedPart[];
    readonly semesterName: readonly MatchedPart[];
    readonly memberName: readonly MatchedPart[];
  };
};

/** One page of the assignments found, and how many were found in all. */
export type AssignmentPage = {
  readonly assignments: readonly FoundAssignment[];
  readonly total: number;
};
