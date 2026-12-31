import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../core/result/public-api/request-result";
import type {
  DeleteOutcome,
  ListDetails,
  ListSummary,
  SaveOutcome,
  SaveRefusal,
} from "../domain/model/distribution-lists";
import type { DistributionListsGateway } from "../domain/ports/distribution-lists-gateway";
import type { components, operations } from "./distribution-lists-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const UNPROCESSABLE = 422;
/** DistributionListsErrorCode UnknownList of the DistributionLists API spec. */
const UNKNOWN_LIST = 1;

/** The DistributionListsErrorCode of saving, by code. */
const SAVE_REFUSALS: ReadonlyMap<number, SaveRefusal> = new Map([
  [UNKNOWN_LIST, "unknown-list"],
  [2, "name-empty"],
  [3, "name-taken"],
]);

/** Sent once: a repetition would find the name taken by the first. */
const ONCE = { retries: 0 };

/**
 * The DistributionListsGateway on the DistributionLists operations of the
 * API (PRD 014). The refusals get their kinds; every other failure is
 * passed on.
 */
export function createDistributionListsApiGateway(
  rpc: RpcClient,
): DistributionListsGateway {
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
  };
}

function isUnknownList(result: RequestResult<unknown>): boolean {
  return (
    result.kind === "serverError" &&
    result.status === UNPROCESSABLE &&
    result.code === UNKNOWN_LIST
  );
}
