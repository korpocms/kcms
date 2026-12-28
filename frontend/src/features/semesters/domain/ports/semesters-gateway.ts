import type {
  AssignmentPage,
  AssignmentSearch,
  ChangeOutcome,
  MemberChoice,
  MemberPosition,
  Position,
  SaveOutcome,
  Semester,
  SemesterJubilees,
  SemesterPage,
  SemesterSearch,
  SemestersSettings,
  SemesterWithAssignments,
  SettingsSaveOutcome,
} from "../model/semesters";

/**
 * The Semesters operations of the API, which the data access layer
 * implements.
 */
export type SemestersGateway = {
  semesters(): Promise<readonly Semester[]>;
  semester(id: string): Promise<SemesterWithAssignments>;
  searchSemesters(search: SemesterSearch): Promise<SemesterPage>;
  searchAssignments(search: AssignmentSearch): Promise<AssignmentPage>;
  saveSemester(semester: {
    readonly id: string | null;
    readonly displayName: string;
    readonly startsOn: string;
  }): Promise<ChangeOutcome>;
  deleteSemester(id: string): Promise<ChangeOutcome>;
  positions(): Promise<readonly Position[]>;
  savePosition(position: {
    readonly id: string | null;
    readonly displayName: string;
    readonly abbreviation: string | null;
    readonly isCharge: boolean;
  }): Promise<SaveOutcome>;
  reorderPositions(ids: readonly string[]): Promise<ChangeOutcome>;
  archivePosition(position: {
    readonly id: string;
    readonly isArchived: boolean;
  }): Promise<ChangeOutcome>;
  deletePosition(id: string): Promise<ChangeOutcome>;
  positionsOfMember(memberId: string): Promise<readonly MemberPosition[]>;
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
    readonly isDischarged: boolean | null;
  }): Promise<ChangeOutcome>;
  members(): Promise<readonly MemberChoice[]>;
  jubilees(): Promise<readonly SemesterJubilees[]>;
  settings(): Promise<SemestersSettings>;
  saveSettings(settings: SemestersSettings): Promise<SettingsSaveOutcome>;
};
