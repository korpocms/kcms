import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import { createSemestersAssembly } from "../internal/assembly/semesters-assembly";

/**
 * A semester from its first day, YYYY-MM-DD, until the next semester
 * starts.
 */
export type SemesterEntry = {
  readonly id: string;
  readonly displayName: string;
  readonly startsOn: string;
};

/**
 * The semester the day, YYYY-MM-DD, belongs to: the latest that started
 * on or before it (PRD 005). Undefined before the first semester. The
 * semesters are newest first. Together with semesterEndsBefore it is the
 * one rule that places days in semesters.
 */
export function semesterOn<T extends { readonly startsOn: string }>(
  semesters: readonly T[],
  day: string,
): T | undefined {
  return semesters.find((semester) => semester.startsOn <= day);
}

/**
 * The day the semester ends before, YYYY-MM-DD: the start of the next
 * semester. Undefined while no semester follows. The semesters are newest
 * first.
 */
export function semesterEndsBefore(
  semesters: readonly { readonly startsOn: string }[],
  semester: { readonly startsOn: string },
): string | undefined {
  const later = semesters.filter((next) => next.startsOn > semester.startsOn);
  return later[later.length - 1]?.startsOn;
}

/**
 * A semester with who holds which position.
 */
export type SemesterDetails = {
  readonly semester: SemesterEntry;
  readonly assignments: readonly {
    readonly positionId: string;
    readonly memberId: string;
    readonly memberName: string;
    readonly isDischarged: boolean;
    readonly canDischarge: boolean;
  }[];
};

/**
 * A position members can hold in a semester.
 */
export type PositionEntry = {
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
 * A position a member held in a semester, which is current when it is
 * the latest semester that has started.
 */
export type MemberPositionEntry = {
  readonly semesterName: string;
  readonly startsOn: string;
  readonly positionId: string;
  readonly positionName: string;
  readonly isCharge: boolean;
  readonly isDischarged: boolean;
  readonly isCurrent: boolean;
};

/**
 * A member that can hold a position.
 */
export type MemberChoiceEntry = {
  readonly id: string;
  readonly name: string;
};

/**
 * How a change ended.
 */
export type SemestersChangeOutcome =
  | "done"
  | "invalid-period"
  | "own-charge"
  | "refused";

/**
 * How saving ended: done with the ID of the saved one, or not done.
 */
export type SemestersSaveOutcome =
  | { readonly outcome: "done"; readonly id: string }
  | { readonly outcome: Exclude<SemestersChangeOutcome, "done"> };

/**
 * The Semesters feature for the rest of the frontend (PRD 005):
 * semesters, positions, and who holds which position.
 */
export type SemestersFacade = {
  semesters(): Promise<readonly SemesterEntry[]>;
  semester(id: string): Promise<SemesterDetails>;
  /** Creates a semester when id is null, otherwise changes it. */
  saveSemester(
    id: string | null,
    displayName: string,
    startsOn: string,
  ): Promise<SemestersChangeOutcome>;
  deleteSemester(id: string): Promise<SemestersChangeOutcome>;
  positions(): Promise<readonly PositionEntry[]>;
  /**
   * Creates a position at the end when id is null, otherwise changes it.
   * A blank abbreviation means none.
   */
  savePosition(
    id: string | null,
    displayName: string,
    abbreviation: string,
    isCharge: boolean,
  ): Promise<SemestersSaveOutcome>;
  /** Puts the positions in the order of the IDs. */
  reorderPositions(ids: readonly string[]): Promise<SemestersChangeOutcome>;
  /** Archives the position, or brings it back to the end of the order. */
  archivePosition(
    id: string,
    isArchived: boolean,
  ): Promise<SemestersChangeOutcome>;
  deletePosition(id: string): Promise<SemestersChangeOutcome>;
  /** Every position the member held, ordered by the semester's start. */
  positionsOfMember(memberId: string): Promise<readonly MemberPositionEntry[]>;
  addAssignment(
    semesterId: string,
    positionId: string,
    memberId: string,
  ): Promise<SemestersChangeOutcome>;
  removeAssignment(
    semesterId: string,
    positionId: string,
    memberId: string,
  ): Promise<SemestersChangeOutcome>;
  /** Marks a held Charge as discharged, or takes that back. */
  discharge(
    semesterId: string,
    positionId: string,
    memberId: string,
    isDischarged: boolean,
  ): Promise<SemestersChangeOutcome>;
  members(): Promise<readonly MemberChoiceEntry[]>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createSemestersFacade(rpc: RpcClient): SemestersFacade {
  const assembly = createSemestersAssembly(rpc);
  const gateway = () => assembly.gateway();
  return {
    semesters: () => gateway().semesters(),
    semester: (id) => gateway().semester(id),
    saveSemester: (id, displayName, startsOn) =>
      gateway().saveSemester({
        id,
        displayName: displayName.trim(),
        startsOn,
      }),
    deleteSemester: (id) => gateway().deleteSemester(id),
    positions: () => gateway().positions(),
    savePosition: (id, displayName, abbreviation, isCharge) =>
      gateway().savePosition({
        id,
        displayName: displayName.trim(),
        abbreviation: abbreviation.trim() === "" ? null : abbreviation.trim(),
        isCharge,
      }),
    reorderPositions: (ids) => gateway().reorderPositions(ids),
    archivePosition: (id, isArchived) =>
      gateway().archivePosition({ id, isArchived }),
    deletePosition: (id) => gateway().deletePosition(id),
    positionsOfMember: (memberId) => gateway().positionsOfMember(memberId),
    addAssignment: (semesterId, positionId, memberId) =>
      gateway().addAssignment({ semesterId, positionId, memberId }),
    removeAssignment: (semesterId, positionId, memberId) =>
      gateway().removeAssignment({ semesterId, positionId, memberId }),
    discharge: (semesterId, positionId, memberId, isDischarged) =>
      gateway().discharge({ semesterId, positionId, memberId, isDischarged }),
    members: () => gateway().members(),
  };
}
