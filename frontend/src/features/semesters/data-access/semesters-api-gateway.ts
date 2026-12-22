import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  ChangeOutcome,
  MemberChoice,
  MemberPosition,
  Position,
  SaveOutcome,
  Semester,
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

/**
 * The SemestersGateway on the Semesters operations of the API (PRD 005).
 * Business errors become a refused outcome, and a refused handover period
 * a rejected one; every other error is thrown.
 */
export function createSemestersApiGateway(rpc: RpcClient): SemestersGateway {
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
