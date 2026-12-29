import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createSemestersAssembly } from "../internal/assembly/semesters-assembly";
import {
  handoverDaysOf,
  MAX_HANDOVER_DAYS,
  MIN_HANDOVER_DAYS,
} from "../internal/handover-rules";
import type {
  AssignmentPage,
  AssignmentSearch,
  ChangeOutcome,
  DischargeState,
  DayRange,
  FoundAssignment,
  FoundSemester,
  MatchedPart,
  NameFilter,
  SaveOutcome,
  SemesterJubilees,
  SemesterPage,
  SemesterSearch,
  SemestersSettings,
  SettingsSaveOutcome,
} from "../model/semesters";

export type {
  AssignmentPage,
  AssignmentSearch,
  DischargeState,
  DayRange,
  FoundAssignment,
  FoundSemester,
  MatchedPart,
  NameFilter,
  SemesterJubilees,
  SemesterPage,
  SemesterSearch,
  SemestersSettings,
  SettingsSaveOutcome,
};
export { handoverDaysOf, MAX_HANDOVER_DAYS, MIN_HANDOVER_DAYS };

/**
 * A semester from its first to its last day, both YYYY-MM-DD. It lasts
 * until the next semester starts; the newest one is open and has no end.
 */
export type SemesterEntry = {
  readonly id: string;
  readonly displayName: string;
  readonly startsOn: string;
  readonly endsOn: string | null;
};

/**
 * A semester with who holds which position.
 */
export type SemesterDetails = {
  readonly semester: SemesterEntry;
  readonly assignments: readonly {
    readonly positionId: string;
    readonly memberId: string;
    readonly memberName: string;
    /** Null while the Convent has not decided, and for an Amt. */
    readonly isDischarged: boolean | null;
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
 * A position a member held in a semester, which is current when it
 * includes today.
 */
export type MemberPositionEntry = {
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
 * A member that can hold a position.
 */
export type MemberChoiceEntry = {
  readonly id: string;
  readonly name: string;
};

/** How a change ended. */
export type SemestersChangeOutcome = ChangeOutcome;

/** How saving ended: done with the ID of the saved one, or not done. */
export type SemestersSaveOutcome = SaveOutcome;

/**
 * The Semesters feature for the rest of the frontend (PRD 005):
 * semesters, positions, and who holds which position.
 */
export type SemestersFacade = {
  semesters(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly SemesterEntry[]>>;
  semester(
    id: string,
    signal: AbortSignal,
  ): Promise<RequestResult<SemesterDetails>>;
  /** One page of the semesters a search finds; needs semesters.view. */
  searchSemesters(
    search: SemesterSearch,
    signal: AbortSignal,
  ): Promise<RequestResult<SemesterPage>>;
  /**
   * One page of who held which position, as a search finds them; needs
   * semesters.view and members.view.
   */
  searchAssignments(
    search: AssignmentSearch,
    signal: AbortSignal,
  ): Promise<RequestResult<AssignmentPage>>;
  /**
   * Creates a semester when id is null, otherwise changes it. It lasts
   * until the next semester starts; no two start on the same day.
   */
  saveSemester(
    id: string | null,
    displayName: string,
    startsOn: string,
  ): Promise<SemestersChangeOutcome>;
  deleteSemester(id: string): Promise<SemestersChangeOutcome>;
  positions(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly PositionEntry[]>>;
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
  positionsOfMember(
    memberId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly MemberPositionEntry[]>>;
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
  /** Records whether a held Charge is discharged, or takes that back (null). */
  discharge(
    semesterId: string,
    positionId: string,
    memberId: string,
    isDischarged: boolean | null,
  ): Promise<SemestersChangeOutcome>;
  members(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly MemberChoiceEntry[]>>;
  /**
   * The Semesterjubiläen of the current semester, then of the next if it
   * is recorded (PRD 005); for every logged-in user.
   */
  jubilees(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly SemesterJubilees[]>>;
  /** The handover period; needs semesters.manage. */
  settings(signal: AbortSignal): Promise<RequestResult<SemestersSettings>>;
  /** Saves the handover period, 0 to 90 days; needs semesters.manage. */
  saveSettings(settings: SemestersSettings): Promise<SettingsSaveOutcome>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createSemestersFacade(rpc: RpcClient): SemestersFacade {
  const assembly = createSemestersAssembly(rpc);
  const gateway = () => assembly.gateway();
  return {
    semesters: (signal) => gateway().semesters(signal),
    semester: (id, signal) => gateway().semester(id, signal),
    searchSemesters: (search, signal) =>
      gateway().searchSemesters(search, signal),
    searchAssignments: (search, signal) =>
      gateway().searchAssignments(search, signal),
    saveSemester: (id, displayName, startsOn) =>
      gateway().saveSemester({
        id,
        displayName: displayName.trim(),
        startsOn,
      }),
    deleteSemester: (id) => gateway().deleteSemester(id),
    positions: (signal) => gateway().positions(signal),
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
    positionsOfMember: (memberId, signal) =>
      gateway().positionsOfMember(memberId, signal),
    addAssignment: (semesterId, positionId, memberId) =>
      gateway().addAssignment({ semesterId, positionId, memberId }),
    removeAssignment: (semesterId, positionId, memberId) =>
      gateway().removeAssignment({ semesterId, positionId, memberId }),
    discharge: (semesterId, positionId, memberId, isDischarged) =>
      gateway().discharge({ semesterId, positionId, memberId, isDischarged }),
    members: (signal) => gateway().members(signal),
    jubilees: (signal) => gateway().jubilees(signal),
    settings: (signal) => gateway().settings(signal),
    saveSettings: (settings) => gateway().saveSettings(settings),
  };
}
