import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  AccountChoice,
  ChangeOutcome,
  Directory,
  Member,
  MemberFieldGroup,
  MemberStatus,
  MemberSummary,
  ProfileOutcome,
  SaveOutcome,
} from "../domain/model/members";
import type { MembersGateway } from "../domain/ports/members-gateway";
import type { components, operations } from "./members-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const UNPROCESSABLE = 422;
const UNKNOWN_MEMBER = 1;
const NO_OWN_MEMBER = 10;

/**
 * The MembersGateway on the Members operations of the API (PRD 005).
 * Business errors become a refused outcome; every other error is thrown.
 */
export function createMembersApiGateway(rpc: RpcClient): MembersGateway {
  const refusal = (error: unknown): "refused" => {
    if (error instanceof ApiProblem && error.status === UNPROCESSABLE) {
      return "refused";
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
    async members(): Promise<readonly MemberSummary[]> {
      const body: Body<"v1/members.list"> = {};
      return (await rpc.call<Schemas["MemberList"]>("v1/members.list", body))
        .members;
    },
    member(id): Promise<Member> {
      const body: Body<"v1/members.get"> = { id };
      return rpc.call<Schemas["Member"]>("v1/members.get", body);
    },
    directory(): Promise<Directory> {
      const body: Body<"v1/members.directory"> = {};
      return rpc.call<Schemas["Directory"]>("v1/members.directory", body);
    },
    saveDates(memberId, leftAt, diedAt) {
      return change("v1/members.dates.save", { memberId, leftAt, diedAt });
    },
    async profile(id): Promise<ProfileOutcome> {
      const body: Body<"v1/members.profile.get"> = { id };
      try {
        return {
          kind: "found",
          profile: await rpc.call<Schemas["MemberProfile"]>(
            "v1/members.profile.get",
            body,
          ),
        };
      } catch (error) {
        if (error instanceof ApiProblem && error.code === NO_OWN_MEMBER) {
          return { kind: "no-own-member" };
        }
        if (error instanceof ApiProblem && error.code === UNKNOWN_MEMBER) {
          return { kind: "not-found" };
        }
        throw error;
      }
    },
    saveMember(id, firstName, lastName) {
      return change("v1/members.save", { id, firstName, lastName });
    },
    deleteMember(id) {
      return change("v1/members.delete", { id });
    },
    addStatusChange(memberId, statusId, since) {
      return change("v1/members.statusChanges.add", {
        memberId,
        statusId,
        since,
      });
    },
    updateStatusChange(memberId, changeId, statusId, since) {
      return change("v1/members.statusChanges.update", {
        memberId,
        changeId,
        statusId,
        since,
      });
    },
    removeStatusChange(memberId, changeId) {
      return change("v1/members.statusChanges.remove", { memberId, changeId });
    },
    async statuses(): Promise<readonly MemberStatus[]> {
      const body: Body<"v1/members.statuses.list"> = {};
      return (
        await rpc.call<Schemas["StatusList"]>("v1/members.statuses.list", body)
      ).statuses;
    },
    async saveStatus(status): Promise<SaveOutcome> {
      const body: Body<"v1/members.statuses.save"> = { ...status };
      try {
        const saved = await rpc.call<Schemas["Status"]>(
          "v1/members.statuses.save",
          body,
        );
        return { outcome: "done", id: saved.id };
      } catch (error) {
        return { outcome: refusal(error) };
      }
    },
    reorderStatuses(ids) {
      return change("v1/members.statuses.reorder", { ids: [...ids] });
    },
    deleteStatus(id) {
      return change("v1/members.statuses.delete", { id });
    },
    async accountChoices(): Promise<readonly AccountChoice[]> {
      const body: Body<"v1/members.accounts.list"> = {};
      return (
        await rpc.call<Schemas["AccountChoiceList"]>(
          "v1/members.accounts.list",
          body,
        )
      ).accounts;
    },
    linkAccount(memberId, accountId) {
      return change("v1/members.account.set", { memberId, accountId });
    },
    async memberFields(memberId): Promise<readonly MemberFieldGroup[]> {
      const body: Body<"v1/members.fields.get"> = { id: memberId };
      return (
        await rpc.call<Schemas["MemberFieldGroupList"]>(
          "v1/members.fields.get",
          body,
        )
      ).groups;
    },
    saveMemberFields(memberId, groupKey, values) {
      return change("v1/members.fields.save", {
        memberId,
        groupKey,
        values: Object.entries(values).map(([key, value]) => ({ key, value })),
      });
    },
  };
}
