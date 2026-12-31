import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  InstallOutcome,
  ModeSaveOutcome,
  UpdateProgress,
  UpdatesCheckOutcome,
  UpdatesOverview,
} from "../domain/model/updates";
import type { PackagesGateway } from "../domain/ports/packages-gateway";
import type { components, operations } from "./packages-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];
/** The PackagesErrorCode values of the API. */
const BUSY = 1;
const SUPERSEDED = 2;
const ALREADY_RUNNING = 3;
const UNSUITABLE = 4;

/**
 * Sent once: a second one would only find the first at work. The answer
 * waits for the source, or for the first step of the update.
 */
const LONG_WORK = { retries: 0, timeoutSeconds: 60 };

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
    async standing(version, signal) {
      const body: Body<"v1/packages.updates.get"> = {};
      const result = await rpc.call<Schemas["UpdatesOverview"]>(
        "v1/packages.updates.get",
        body,
        { signal, retries: 0, returnsUpdatePause: true },
      );
      if (result.kind !== "success") {
        return result;
      }
      const { installedVersion } = result.data;
      if (installedVersion === version) {
        // The new version answers, so nothing else of it is read.
        return { kind: "success", data: { installedVersion, overview: null } };
      }
      const overview = overviewOf(result.data);
      return overview === null
        ? { kind: "invalidResponse" }
        : { kind: "success", data: { installedVersion, overview } };
    },
    async check(): Promise<UpdatesCheckOutcome> {
      const body: Body<"v1/packages.updates.check"> = {};
      const result = await rpc.call<Schemas["UpdatesOverview"]>(
        "v1/packages.updates.check",
        body,
        LONG_WORK,
      );
      if (result.kind === "serverError" && result.code === BUSY) {
        return { kind: "busy" };
      }
      if (result.kind !== "success") {
        return result;
      }
      const overview = overviewOf(result.data);
      return overview === null
        ? { kind: "invalidResponse" }
        : { kind: "checked", overview };
    },
    async install(updateId): Promise<InstallOutcome> {
      const body: Body<"v1/packages.updates.install"> = { updateId };
      const result = await rpc.call<unknown>(
        "v1/packages.updates.install",
        body,
        LONG_WORK,
      );
      if (result.kind === "success") {
        return { kind: "requested" };
      }
      if (result.kind === "serverError") {
        switch (result.code) {
          case SUPERSEDED:
            return { kind: "superseded" };
          case ALREADY_RUNNING:
            return { kind: "alreadyRunning" };
          case UNSUITABLE:
            return { kind: "unsuitable" };
        }
      }
      return result;
    },
    async saveMode(mode): Promise<ModeSaveOutcome> {
      const body: Body<"v1/packages.updates.mode.save"> = { mode };
      const result = await rpc.call<unknown>(
        "v1/packages.updates.mode.save",
        body,
      );
      return result.kind === "success" ? { kind: "saved" } : result;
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
