import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import type {
  AssignmentPage,
  ChangeOutcome,
  ChangeRefusal,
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
 * Business errors become a refusal, and a refused handover period a
 * rejected one; every other failure is passed on.
 */
export function createSemestersApiGateway(rpc: RpcClient): SemestersGateway {
  const change = async <Operation extends keyof operations>(
    operation: Operation,
    body: Body<Operation>,
  ): Promise<ChangeOutcome> => {
    const result = await rpc.call<unknown>(operation, body);
    return result.kind === "success" ? { kind: "done" } : refusedOr(result);
  };
  return {
    async semesters(signal): Promise<RequestResult<readonly Semester[]>> {
      const body: Body<"v1/semesters.list"> = {};
      const result = await rpc.call<Schemas["SemesterList"]>(
        "v1/semesters.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.semesters }
        : result;
    },
    semester(id, signal): Promise<RequestResult<SemesterWithAssignments>> {
      const body: Body<"v1/semesters.get"> = { id };
      return rpc.call<Schemas["SemesterDetails"]>("v1/semesters.get", body, {
        signal,
      });
    },
    async searchSemesters(
      search,
      signal,
    ): Promise<RequestResult<SemesterPage>> {
      const body: Body<"v1/semesters.search"> = search;
      const result = await rpc.call<Schemas["SemesterSearchResult"]>(
        "v1/semesters.search",
        body,
        { signal },
      );
      if (result.kind !== "success") {
        return result;
      }
      return {
        kind: "success",
        data: {
          semesters: result.data.semesters.map((semester) => ({
            id: semester.id,
            displayName: semester.displayName,
            startsOn: semester.startsOn,
            endsOn: semester.endsOn,
            highlights: matchedParts(semester.highlights),
            guessed: semester.guessed,
          })),
          total: result.data.total,
        },
      };
    },
    async searchAssignments(
      search,
      signal,
    ): Promise<RequestResult<AssignmentPage>> {
      const body: Body<"v1/semesters.assignments.search"> = search;
      const result = await rpc.call<Schemas["AssignmentSearchResult"]>(
        "v1/semesters.assignments.search",
        body,
        { signal },
      );
      if (result.kind !== "success") {
        return result;
      }
      return {
        kind: "success",
        data: {
          assignments: result.data.assignments.map((assignment) => ({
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
          total: result.data.total,
        },
      };
    },
    saveSemester(semester) {
      return change("v1/semesters.save", { ...semester });
    },
    deleteSemester(id) {
      return change("v1/semesters.delete", { id });
    },
    async positions(signal): Promise<RequestResult<readonly Position[]>> {
      const body: Body<"v1/semesters.positions.list"> = {};
      const result = await rpc.call<Schemas["PositionList"]>(
        "v1/semesters.positions.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.positions }
        : result;
    },
    async savePosition(position): Promise<SaveOutcome> {
      const body: Body<"v1/semesters.positions.save"> = { ...position };
      const result = await rpc.call<Schemas["Position"]>(
        "v1/semesters.positions.save",
        body,
        ONCE,
      );
      return result.kind === "success"
        ? { kind: "done", id: result.data.id }
        : refusedOr(result);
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
    async positionsOfMember(
      memberId,
      signal,
    ): Promise<RequestResult<readonly MemberPosition[]>> {
      const body: Body<"v1/semesters.positions.ofMember"> = { memberId };
      const result = await rpc.call<Schemas["MemberPositionList"]>(
        "v1/semesters.positions.ofMember",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.positions }
        : result;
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
    async jubilees(
      signal,
    ): Promise<RequestResult<readonly SemesterJubilees[]>> {
      const body: Body<"v1/semesters.jubilees"> = {};
      const result = await rpc.call<Schemas["SemesterJubileeList"]>(
        "v1/semesters.jubilees",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.semesters }
        : result;
    },
    async members(signal): Promise<RequestResult<readonly MemberChoice[]>> {
      const body: Body<"v1/semesters.members.list"> = {};
      const result = await rpc.call<Schemas["MemberChoiceList"]>(
        "v1/semesters.members.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.members }
        : result;
    },
    settings(signal): Promise<RequestResult<SemestersSettings>> {
      const body: Body<"v1/semesters.settings.get"> = {};
      return rpc.call<Schemas["SemestersSettings"]>(
        "v1/semesters.settings.get",
        body,
        { signal },
      );
    },
    async saveSettings(settings): Promise<SettingsSaveOutcome> {
      const body: Body<"v1/semesters.settings.save"> = { ...settings };
      const result = await rpc.call<Schemas["SemestersSettings"]>(
        "v1/semesters.settings.save",
        body,
      );
      if (result.kind === "success") {
        return { kind: "saved" };
      }
      return result.kind === "serverError" && result.status === BAD_REQUEST
        ? { kind: "rejected" }
        : result;
    },
  };
}

function refusedOr(
  failure: RequestFailure,
): { readonly kind: ChangeRefusal } | RequestFailure {
  if (failure.kind !== "serverError" || failure.status !== UNPROCESSABLE) {
    return failure;
  }
  switch (failure.code) {
    case START_DATE_TAKEN:
      return { kind: "start-taken" };
    case OWN_CHARGE:
      return { kind: "own-charge" };
    default:
      return { kind: "refused" };
  }
}

/** The [start, end) pairs of the API as matched parts. */
function matchedParts(
  pairs: readonly (readonly number[])[],
): readonly MatchedPart[] {
  return pairs.map(([start = 0, end = 0]) => [start, end] as const);
}
