import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { LegacyRpcClient } from "../../../core/network/public-api/legacy-clients";
import type {
  AssignmentPage,
  ChangeOutcome,
  MemberChoice,
  MemberPosition,
  Position,
  SaveOutcome,
  Semester,
  SemesterJubilees,
  MatchedPart,
  SemesterPage,
  SemestersSettings,
  SemesterWithAssignments,
  SettingsSaveOutcome,
} from "../domain/model/semesters";
import type { SemestersGateway } from "../domain/ports/semesters-gateway";
import type { components, operations } from "./semesters-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const BAD_REQUEST = 400;
const UNPROCESSABLE = 422;
/** SemestersErrorCode StartDateTaken of the Semesters API spec. */
const START_DATE_TAKEN = 4;
/** SemestersErrorCode OwnCharge of the Semesters API spec. */
const OWN_CHARGE = 7;

/** Sent once: a repetition could create the position twice. */
const ONCE = { retries: 0 };

/**
 * The SemestersGateway on the Semesters operations of the API (PRD 005).
 * Business errors become a refused outcome, and a refused handover period
 * a rejected one; every other error is thrown.
 */
export function createSemestersApiGateway(
  rpc: LegacyRpcClient,
): SemestersGateway {
  const refusal = (error: unknown): Exclude<ChangeOutcome, "done"> => {
    if (error instanceof ApiProblem && error.status === UNPROCESSABLE) {
      switch (error.code) {
        case START_DATE_TAKEN:
          return "start-taken";
        case OWN_CHARGE:
          return "own-charge";
        default:
          return "refused";
      }
    }
    throw error;
  };
  const change = async <Operation extends keyof operations>(
    operation: Operation,
    body: Body<Operation>,
  ): Promise<ChangeOutcome> => {
    try {
      await rpc.call<unknown>(operation, body);
      return "done";
    } catch (error) {
      return refusal(error);
    }
  };
  return {
    async semesters(): Promise<readonly Semester[]> {
      const body: Body<"v1/semesters.list"> = {};
      return (
        await rpc.call<Schemas["SemesterList"]>("v1/semesters.list", body)
      ).semesters;
    },
    semester(id): Promise<SemesterWithAssignments> {
      const body: Body<"v1/semesters.get"> = { id };
      return rpc.call<Schemas["SemesterDetails"]>("v1/semesters.get", body);
    },
    async searchSemesters(search): Promise<SemesterPage> {
      const body: Body<"v1/semesters.search"> = search;
      const result = await rpc.call<Schemas["SemesterSearchResult"]>(
        "v1/semesters.search",
        body,
      );
      return {
        semesters: result.semesters.map((semester) => ({
          id: semester.id,
          displayName: semester.displayName,
          startsOn: semester.startsOn,
          endsOn: semester.endsOn,
          highlights: matchedParts(semester.highlights),
          guessed: semester.guessed,
        })),
        total: result.total,
      };
    },
    async searchAssignments(search): Promise<AssignmentPage> {
      const body: Body<"v1/semesters.assignments.search"> = search;
      const result = await rpc.call<Schemas["AssignmentSearchResult"]>(
        "v1/semesters.assignments.search",
        body,
      );
      return {
        assignments: result.assignments.map((assignment) => ({
          semesterId: assignment.semesterId,
          semesterName: assignment.semesterName,
          startsOn: assignment.startsOn,
          positionId: assignment.positionId,
          positionName: assignment.positionName,
          abbreviation: assignment.abbreviation,
          isCharge: assignment.isCharge,
          memberId: assignment.memberId,
          memberName: assignment.memberName,
          isDischarged: assignment.isDischarged,
          guessed: assignment.guessed,
          highlights: {
            positionName: matchedParts(assignment.highlights.positionName),
            semesterName: matchedParts(assignment.highlights.semesterName),
            memberName: matchedParts(assignment.highlights.memberName),
          },
        })),
        total: result.total,
      };
    },
    saveSemester(semester) {
      return change("v1/semesters.save", { ...semester });
    },
    deleteSemester(id) {
      return change("v1/semesters.delete", { id });
    },
    async positions(): Promise<readonly Position[]> {
      const body: Body<"v1/semesters.positions.list"> = {};
      return (
        await rpc.call<Schemas["PositionList"]>(
          "v1/semesters.positions.list",
          body,
        )
      ).positions;
    },
    async savePosition(position): Promise<SaveOutcome> {
      const body: Body<"v1/semesters.positions.save"> = { ...position };
      try {
        const saved = await rpc.call<Schemas["Position"]>(
          "v1/semesters.positions.save",
          body,
          ONCE,
        );
        return { outcome: "done", id: saved.id };
      } catch (error) {
        return { outcome: refusal(error) };
      }
    },
    reorderPositions(ids) {
      return change("v1/semesters.positions.reorder", { ids: [...ids] });
    },
    archivePosition(position) {
      return change("v1/semesters.positions.archive", { ...position });
    },
    deletePosition(id) {
      return change("v1/semesters.positions.delete", { id });
    },
    async positionsOfMember(memberId): Promise<readonly MemberPosition[]> {
      const body: Body<"v1/semesters.positions.ofMember"> = { memberId };
      return (
        await rpc.call<Schemas["MemberPositionList"]>(
          "v1/semesters.positions.ofMember",
          body,
        )
      ).positions;
    },
    addAssignment(assignment) {
      return change("v1/semesters.assignments.add", { ...assignment });
    },
    removeAssignment(assignment) {
      return change("v1/semesters.assignments.remove", { ...assignment });
    },
    discharge(discharge) {
      return change("v1/semesters.assignments.discharge", { ...discharge });
    },
    async jubilees(): Promise<readonly SemesterJubilees[]> {
      const body: Body<"v1/semesters.jubilees"> = {};
      return (
        await rpc.call<Schemas["SemesterJubileeList"]>(
          "v1/semesters.jubilees",
          body,
        )
      ).semesters;
    },
    async members(): Promise<readonly MemberChoice[]> {
      const body: Body<"v1/semesters.members.list"> = {};
      return (
        await rpc.call<Schemas["MemberChoiceList"]>(
          "v1/semesters.members.list",
          body,
        )
      ).members;
    },
    settings(): Promise<SemestersSettings> {
      const body: Body<"v1/semesters.settings.get"> = {};
      return rpc.call<Schemas["SemestersSettings"]>(
        "v1/semesters.settings.get",
        body,
      );
    },
    async saveSettings(settings): Promise<SettingsSaveOutcome> {
      const body: Body<"v1/semesters.settings.save"> = { ...settings };
      try {
        await rpc.call<Schemas["SemestersSettings"]>(
          "v1/semesters.settings.save",
          body,
        );
        return "saved";
      } catch (error) {
        if (error instanceof ApiProblem && error.status === BAD_REQUEST) {
          return "rejected";
        }
        throw error;
      }
    },
  };
}

/** The [start, end) pairs of the API as matched parts. */
function matchedParts(
  pairs: readonly (readonly number[])[],
): readonly MatchedPart[] {
  return pairs.map(([start = 0, end = 0]) => [start, end] as const);
}
