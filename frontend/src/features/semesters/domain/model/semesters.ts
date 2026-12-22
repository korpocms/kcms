/**
 * A semester from its first to its last day, both YYYY-MM-DD.
 */
export type Semester = {
  readonly id: string;
  readonly displayName: string;
  readonly startsOn: string;
  readonly endsOn: string;
};

/**
 * A member holds a position in a semester. The name is empty if the
 * member is gone.
 */
export type Assignment = {
  readonly positionId: string;
  readonly memberId: string;
  readonly memberName: string;
  /** Whether the Convent discharged this Charge; false for an Amt. */
  readonly isDischarged: boolean;
  /** Whether the caller may discharge this Charge or take that back. */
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
  readonly endsOn: string;
  readonly positionId: string;
  readonly positionName: string;
  readonly isCharge: boolean;
  readonly isCurrent: boolean;
};

/**
 * A member that can hold a position.
 */
export type MemberChoice = {
  readonly id: string;
  readonly name: string;
};

/**
 * How a change ended: done, refused because the period is invalid or
 * overlaps another semester, or refused for another reason.
 */
export type ChangeOutcome =
  | "done"
  | "invalid-period"
  | "own-charge"
  | "refused";

/**
 * How saving ended: done with the ID of the saved one, or not done.
 */
export type SaveOutcome =
  | { readonly outcome: "done"; readonly id: string }
  | { readonly outcome: Exclude<ChangeOutcome, "done"> };
