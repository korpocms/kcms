import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { UpdateProgress, UpdatesOverview } from "../domain/model/updates";
import type { PackagesGateway } from "../domain/ports/packages-gateway";
import type { components, operations } from "./packages-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];
type ApiUpdate = NonNullable<Schemas["UpdatesOverview"]["update"]>;

/**
 * The PackagesGateway on the Packages operations of the API.
 */
export function createPackagesApiGateway(rpc: RpcClient): PackagesGateway {
  return {
    async updates(signal) {
      const body: Body<"v1/packages.updates.get"> = {};
      const result = await rpc.call<Schemas["UpdatesOverview"]>(
        "v1/packages.updates.get",
        body,
        { signal },
      );
      if (result.kind !== "success") {
        return result;
      }
      const data = overviewOf(result.data);
      return data === null
        ? { kind: "invalidResponse" }
        : { kind: "success", data };
    },
  };
}

/** The state with its times as dates, or null if the answer is incomplete. */
function overviewOf(
  overview: Schemas["UpdatesOverview"],
): UpdatesOverview | null {
  const { lastCheck, lastCompleted, update } = overview;
  const progress = update === null ? null : progressOf(update);
  if (update !== null && progress === null) {
    return null;
  }
  return {
    installedVersion: overview.installedVersion,
    mode: overview.mode,
    lastCheck:
      lastCheck === null
        ? null
        : { at: new Date(lastCheck.at), failed: lastCheck.failed },
    lastCompleted:
      lastCompleted === null
        ? null
        : { version: lastCompleted.version, at: new Date(lastCompleted.at) },
    update:
      update === null || progress === null
        ? null
        : {
            id: update.id,
            version: update.version,
            changesUrl: update.changesUrl,
            progress,
          },
  };
}

/**
 * Where the update stands, or null if the failure of a failed or the PHP
 * version of an unsuitable one is missing.
 */
function progressOf(update: ApiUpdate): UpdateProgress | null {
  const { failure, requiredPhp } = update;
  switch (update.state) {
    case "available":
    case "waiting":
    case "preparing":
      return { state: update.state };
    case "failed":
      return failure === undefined
        ? null
        : {
            state: "failed",
            failure: {
              step: failure.step,
              detail: failure.detail,
              at: new Date(failure.at),
              retryAt:
                failure.retryAt === undefined
                  ? null
                  : new Date(failure.retryAt),
            },
          };
    case "unsuitable":
      return requiredPhp === undefined
        ? null
        : { state: "unsuitable", requiredPhp };
  }
}
