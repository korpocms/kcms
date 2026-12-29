import type { RequestResult } from "../../../../core/result/public-api/request-result";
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
  semesters(signal: AbortSignal): Promise<RequestResult<readonly Semester[]>>;
  semester(
    id: string,
    signal: AbortSignal,
  ): Promise<RequestResult<SemesterWithAssignments>>;
  searchSemesters(
    search: SemesterSearch,
    signal: AbortSignal,
  ): Promise<RequestResult<SemesterPage>>;
  searchAssignments(
    search: AssignmentSearch,
    signal: AbortSignal,
  ): Promise<RequestResult<AssignmentPage>>;
  saveSemester(semester: {
    readonly id: string | null;
    readonly displayName: string;
    readonly startsOn: string;
  }): Promise<ChangeOutcome>;
  deleteSemester(id: string): Promise<ChangeOutcome>;
  positions(signal: AbortSignal): Promise<RequestResult<readonly Position[]>>;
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
  positionsOfMember(
    memberId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly MemberPosition[]>>;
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
  members(signal: AbortSignal): Promise<RequestResult<readonly MemberChoice[]>>;
  jubilees(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly SemesterJubilees[]>>;
  settings(signal: AbortSignal): Promise<RequestResult<SemestersSettings>>;
  saveSettings(settings: SemestersSettings): Promise<SettingsSaveOutcome>;
};
