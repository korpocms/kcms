import type {
  ChangeOutcome,
  MemberChoice,
  Position,
  Semester,
  SemesterWithAssignments,
} from "../model/semesters";

/**
 * The Semesters operations of the API, which the data access layer
 * implements.
 */
export type SemestersGateway = {
  semesters(): Promise<readonly Semester[]>;
  semester(id: string): Promise<SemesterWithAssignments>;
  saveSemester(semester: {
    readonly id: string | null;
    readonly displayName: string;
    readonly startsOn: string;
    readonly endsOn: string;
  }): Promise<ChangeOutcome>;
  deleteSemester(id: string): Promise<ChangeOutcome>;
  positions(): Promise<readonly Position[]>;
  savePosition(position: {
    readonly id: string | null;
    readonly displayName: string;
    readonly abbreviation: string | null;
    readonly isCharge: boolean;
  }): Promise<ChangeOutcome>;
  reorderPositions(ids: readonly string[]): Promise<ChangeOutcome>;
  deletePosition(id: string): Promise<ChangeOutcome>;
  addAssignment(assignment: {
    readonly semesterId: string;
    readonly positionId: string;
    readonly memberId: string;
  }): Promise<ChangeOutcome>;
  removeAssignment(assignment: {
    readonly semesterId: string;
    readonly positionId: string;
    readonly memberId: string;
  }): Promise<ChangeOutcome>;
  discharge(discharge: {
    readonly semesterId: string;
    readonly positionId: string;
    readonly memberId: string;
    readonly isDischarged: boolean;
  }): Promise<ChangeOutcome>;
  members(): Promise<readonly MemberChoice[]>;
};
