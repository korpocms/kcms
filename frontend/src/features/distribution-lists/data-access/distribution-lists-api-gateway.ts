import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../core/result/public-api/request-result";
import type {
  ChoiceOutcome,
  DeleteOutcome,
  EntryOutcome,
  ListDetails,
  ListSummary,
  ListsProfileOutcome,
  SaveOutcome,
  SaveRefusal,
} from "../domain/model/distribution-lists";
import type { DistributionListsGateway } from "../domain/ports/distribution-lists-gateway";
import type { components, operations } from "./distribution-lists-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const FORBIDDEN = 403;
const UNPROCESSABLE = 422;
/** DistributionListsErrorCode UnknownList of the DistributionLists API spec. */
const UNKNOWN_LIST = 1;

/** The DistributionListsErrorCode of saving, by code. */
const SAVE_REFUSALS: ReadonlyMap<number, SaveRefusal> = new Map([
  [UNKNOWN_LIST, "unknown-list"],
  [2, "name-empty"],
  [3, "name-taken"],
]);

/** The DistributionListsErrorCode of joining and leaving, by code. */
const CHOICE_REFUSALS: ReadonlyMap<
  number,
  "unknown-list" | "unknown-member" | "not-allowed"
> = new Map([
  [UNKNOWN_LIST, "unknown-list"],
  [4, "unknown-member"],
  [5, "not-allowed"],
]);

/**
 * The DistributionListsErrorCode of adding and removing by hand, by code.
 * Whoever left or died (7) can be on a list as little as whom nobody knows.
 */
const ENTRY_REFUSALS: ReadonlyMap<
  number,
  "unknown-list" | "unknown-member" | "not-by-hand"
> = new Map([
  [UNKNOWN_LIST, "unknown-list"],
  [4, "unknown-member"],
  [6, "not-by-hand"],
  [7, "unknown-member"],
]);

/** Sent once: a repetition would find the name taken by the first. */
const ONCE = { retries: 0 };

/**
 * The DistributionListsGateway on the DistributionLists operations of the
 * API (PRD 014). The refusals get their kinds, and a refused permission
 * hides the section of a profile; every other failure is passed on.
 */
export function createDistributionListsApiGateway(
  rpc: RpcClient,
): DistributionListsGateway {
  const saveEntry = async (
    operation:
      | "v1/distributionLists.entries.add"
      | "v1/distributionLists.entries.remove",
    listId: string,
    memberId: string,
  ): Promise<EntryOutcome> => {
    const body: Body<typeof operation> = { listId, memberRef: memberId };
    const result = await rpc.call<Schemas["DistributionListDetails"]>(
      operation,
      body,
    );
    if (result.kind === "success") {
      return { kind: "saved", details: result.data };
    }
    const refusal =
      result.kind === "serverError" && result.status === UNPROCESSABLE
        ? ENTRY_REFUSALS.get(result.code ?? 0)
        : undefined;
    return refusal === undefined ? result : { kind: refusal };
  };
  return {
    async lists(signal): Promise<RequestResult<readonly ListSummary[]>> {
      const body: Body<"v1/distributionLists.list"> = {};
      const result = await rpc.call<Schemas["DistributionListsOverview"]>(
        "v1/distributionLists.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.lists }
        : result;
    },
    async list(id, signal): Promise<RequestResult<ListDetails | null>> {
      const body: Body<"v1/distributionLists.get"> = { id };
      const result = await rpc.call<Schemas["DistributionListDetails"]>(
        "v1/distributionLists.get",
        body,
        { signal },
      );
      return isUnknownList(result) ? { kind: "success", data: null } : result;
    },
    async save(id, list): Promise<SaveOutcome> {
      const body: Body<"v1/distributionLists.save"> = {
        id,
        name: list.name,
        description: list.description,
        hidden: list.hidden,
        statusRules: list.statusRules.map(({ statusId, rule }) => ({
          statusId,
          rule,
        })),
        positionRules: list.positionRules.map(({ positionId, rule }) => ({
          positionId,
          rule,
        })),
      };
      const result = await rpc.call<Schemas["DistributionListDetails"]>(
        "v1/distributionLists.save",
        body,
        ONCE,
      );
      if (result.kind === "success") {
        return { kind: "saved", details: result.data };
      }
      const refusal =
        result.kind === "serverError" && result.status === UNPROCESSABLE
          ? SAVE_REFUSALS.get(result.code ?? 0)
          : undefined;
      return refusal === undefined ? result : { kind: refusal };
    },
    async delete(id): Promise<DeleteOutcome> {
      const body: Body<"v1/distributionLists.delete"> = { id };
      const result = await rpc.call<unknown>(
        "v1/distributionLists.delete",
        body,
      );
      if (result.kind === "success") {
        return { kind: "deleted" };
      }
      return isUnknownList(result) ? { kind: "unknown-list" } : result;
    },
    addEntry: (listId, memberId) =>
      saveEntry("v1/distributionLists.entries.add", listId, memberId),
    removeEntry: (listId, memberId) =>
      saveEntry("v1/distributionLists.entries.remove", listId, memberId),
    async profile(
      memberId,
      signal,
    ): Promise<RequestResult<ListsProfileOutcome>> {
      const body: Body<"v1/distributionLists.profile.get"> = {
        memberRef: memberId,
      };
      const result = await rpc.call<Schemas["DistributionListsProfile"]>(
        "v1/distributionLists.profile.get",
        body,
        { signal },
      );
      if (result.kind === "success") {
        return {
          kind: "success",
          data: { kind: "visible", profile: result.data },
        };
      }
      return result.kind === "serverError" && result.status === FORBIDDEN
        ? { kind: "success", data: { kind: "hidden" } }
        : result;
    },
    async saveChoice(memberId, listId, on): Promise<ChoiceOutcome> {
      const body: Body<"v1/distributionLists.profile.save"> = {
        memberRef: memberId,
        listId,
        on,
      };
      const result = await rpc.call<Schemas["DistributionListsProfile"]>(
        "v1/distributionLists.profile.save",
        body,
      );
      if (result.kind === "success") {
        return { kind: "saved", profile: result.data };
      }
      const refusal =
        result.kind === "serverError" && result.status === UNPROCESSABLE
          ? CHOICE_REFUSALS.get(result.code ?? 0)
          : undefined;
      return refusal === undefined ? result : { kind: refusal };
    },
  };
}

function isUnknownList(result: RequestResult<unknown>): boolean {
  return (
    result.kind === "serverError" &&
    result.status === UNPROCESSABLE &&
    result.code === UNKNOWN_LIST
  );
}
