import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import type {
  ChangeRefusalReason,
  CreateOutcome,
  DeleteOutcome,
  Entry,
  MoveOutcome,
  RefusalReason,
  RenameOutcome,
  SearchPage,
  SetGrantsOutcome,
  SettingsSaveOutcome,
  UploadOutcome,
} from "../domain/model/files";
import type { FilesGateway } from "../domain/ports/files-gateway";
import type { components, operations } from "./files-api-types";

/** The operations that take JSON; an upload takes multipart/form-data. */
type JsonOperation =
  | "v1/files.list"
  | "v1/files.search"
  | "v1/files.directory.create"
  | "v1/files.directory.info"
  | "v1/files.grants.set"
  | "v1/files.groups.search"
  | "v1/files.rename"
  | "v1/files.move.preview"
  | "v1/files.move"
  | "v1/files.delete.preview"
  | "v1/files.delete"
  | "v1/files.activity.list"
  | "v1/files.usage"
  | "v1/files.settings.get"
  | "v1/files.settings.save";
type Body<Operation extends JsonOperation> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const BAD_REQUEST = 400;
const FORBIDDEN = 403;
const CONTENT_TOO_LARGE = 413;
const UNPROCESSABLE = 422;
const SERVICE_UNAVAILABLE = 503;

/** The FilesErrorCode of the Files API spec. */
const UNKNOWN_DIRECTORY = 1;
const INVALID_NAME = 2;
const NAME_TAKEN = 3;
const INSUFFICIENT_SPACE = 4;
const MAINTENANCE_IN_PROGRESS = 5;
const UNKNOWN_GROUP = 6;
const MOVE_INTO_OWN_SUBTREE = 7;

/** The address below which the files' content is delivered. */
const CONTENT_PATH = "/content/files";

/** Sent once: a repetition could store the file twice. */
const ONCE = { retries: 0 };

/**
 * The FilesGateway on the Files operations of the API. Business errors,
 * a file too large for the host, and a pause for an update that outlasts
 * the retries become a refused outcome; every other failure is passed on.
 */
export function createFilesApiGateway(rpc: RpcClient): FilesGateway {
  return {
    async list(directoryId, signal) {
      const body: Body<"v1/files.list"> = { directoryId };
      return orMissing(
        await rpc.call<Schemas["FilesListing"]>("v1/files.list", body, {
          signal,
        }),
      );
    },
    async search(search, signal): Promise<RequestResult<SearchPage>> {
      const body: Body<"v1/files.search"> = search;
      const result = await rpc.call<Schemas["FilesSearchResult"]>(
        "v1/files.search",
        body,
        { signal },
      );
      if (result.kind !== "success") {
        return result;
      }
      return {
        kind: "success",
        data: {
          entries: result.data.entries.map((entry) => ({
            id: entry.id,
            kind: entry.kind,
            name: entry.name,
            mediaType: entry.mediaType,
            size: entry.size,
            updatedAt: entry.updatedAt,
            updatedBy: entry.updatedBy,
            directoryId: entry.directoryId,
            path: entry.path,
            highlights: entry.highlights.map(
              ([start = 0, end = 0]) => [start, end] as const,
            ),
            guessed: entry.guessed,
          })),
          total: result.data.total,
        },
      };
    },
    async createDirectory(parentId, name): Promise<CreateOutcome> {
      const body: Body<"v1/files.directory.create"> = { parentId, name };
      const result = await rpc.call<Schemas["FilesEntry"]>(
        "v1/files.directory.create",
        body,
      );
      return result.kind === "success"
        ? { kind: "created", entry: result.data }
        : refusal(result);
    },
    async upload(
      directoryId,
      file,
      onConflict,
      progress,
    ): Promise<UploadOutcome> {
      const meta: Schemas["FilesUploadMeta"] = { directoryId, onConflict };
      const result = await rpc.upload<Schemas["FilesEntry"]>(
        "v1/files.upload",
        meta,
        file,
        { ...ONCE, ...progress },
      );
      return result.kind === "success"
        ? { kind: "uploaded", entry: result.data }
        : refusal(result);
    },
    async directoryInfo(directoryId, signal) {
      const body: Body<"v1/files.directory.info"> = { directoryId };
      return orMissing(
        await rpc.call<Schemas["FilesDirectoryInfo"]>(
          "v1/files.directory.info",
          body,
          { signal },
        ),
      );
    },
    async setGrants(directoryId, grants): Promise<SetGrantsOutcome> {
      const body: Body<"v1/files.grants.set"> = { directoryId, grants };
      const result = await rpc.call<Schemas["FilesGrants"]>(
        "v1/files.grants.set",
        body,
      );
      if (result.kind === "success") {
        return { kind: "saved", grants: result.data.grants };
      }
      if (result.kind !== "serverError") {
        return result;
      }
      if (result.status === SERVICE_UNAVAILABLE) {
        return { kind: "refused", reason: "maintenance" };
      }
      if (isBusinessError(result, UNKNOWN_GROUP)) {
        return { kind: "refused", reason: "unknownGroup" };
      }
      if (isBusinessError(result, UNKNOWN_DIRECTORY)) {
        return { kind: "refused", reason: "gone" };
      }
      return result;
    },
    async searchGroups(query, signal) {
      const body: Body<"v1/files.groups.search"> = { query };
      const result = await rpc.call<Schemas["FilesGroupsSearchResult"]>(
        "v1/files.groups.search",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.groups }
        : result;
    },
    async rename(id, name): Promise<RenameOutcome> {
      const body: Body<"v1/files.rename"> = { id, name };
      const result = await rpc.call<Schemas["FilesEntry"]>(
        "v1/files.rename",
        body,
      );
      return result.kind === "success"
        ? { kind: "renamed", entry: result.data }
        : (nameTaken(result) ?? changeRefusal(result));
    },
    async previewMove(ids, targetId, signal) {
      const body: Body<"v1/files.move.preview"> = { ids, targetId };
      const result = await rpc.call<Schemas["FilesMovePreview"]>(
        "v1/files.move.preview",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: { kind: "preview", preview: result.data } }
        : refusedPreview(result);
    },
    async move(ids, targetId, onConflict): Promise<MoveOutcome> {
      const body: Body<"v1/files.move"> = { ids, targetId, onConflict };
      const result = await rpc.call<Schemas["FilesEntries"]>(
        "v1/files.move",
        body,
      );
      return result.kind === "success"
        ? { kind: "moved", entries: result.data.entries }
        : (nameTaken(result) ?? changeRefusal(result));
    },
    async previewDelete(ids, signal) {
      const body: Body<"v1/files.delete.preview"> = { ids };
      const result = await rpc.call<Schemas["FilesDeletePreview"]>(
        "v1/files.delete.preview",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: { kind: "preview", ...result.data } }
        : refusedPreview(result);
    },
    async delete(ids): Promise<DeleteOutcome> {
      const body: Body<"v1/files.delete"> = { ids };
      const result = await rpc.call<Schemas["FilesDeleted"]>(
        "v1/files.delete",
        body,
      );
      return result.kind === "success"
        ? { kind: "deleted", deleted: result.data.deleted }
        : changeRefusal(result);
    },
    activity(cursor, signal) {
      const body: Body<"v1/files.activity.list"> = { cursor };
      return rpc.call<Schemas["FilesActivityPage"]>(
        "v1/files.activity.list",
        body,
        { signal },
      );
    },
    usage(signal) {
      const body: Body<"v1/files.usage"> = {};
      return rpc.call<Schemas["FilesUsage"]>("v1/files.usage", body, {
        signal,
      });
    },
    settings(signal) {
      const body: Body<"v1/files.settings.get"> = {};
      return rpc.call<Schemas["FilesSettings"]>("v1/files.settings.get", body, {
        signal,
      });
    },
    async saveSettings(settings): Promise<SettingsSaveOutcome> {
      const body: Body<"v1/files.settings.save"> = settings;
      const result = await rpc.call<Schemas["FilesSettings"]>(
        "v1/files.settings.save",
        body,
      );
      if (result.kind === "success") {
        return { kind: "saved" };
      }
      return result.kind === "serverError" && result.status === BAD_REQUEST
        ? { kind: "rejected" }
        : result;
    },
    contentUrl(entry: Entry, disposition): string {
      const address = `${CONTENT_PATH}/${encodeURIComponent(entry.id)}/${encodeURIComponent(entry.name)}`;
      switch (disposition) {
        case "open":
          return address;
        case "download":
          return `${address}?download`;
      }
    },
  };
}

/** null for a directory that is missing or that the caller may not read. */
function orMissing<Data>(
  result: RequestResult<Data>,
): RequestResult<Data | null> {
  return isBusinessError(result, UNKNOWN_DIRECTORY)
    ? { kind: "success", data: null }
    : result;
}

/** Whether the API refused with the FilesErrorCode. */
function isBusinessError(
  result: RequestResult<unknown>,
  code: number,
): boolean {
  return (
    result.kind === "serverError" &&
    result.status === UNPROCESSABLE &&
    result.code === code
  );
}

/**
 * The outcome of a refused change, shared by uploads and new directories,
 * or the failure when it is no refusal.
 */
function refusal(
  failure: RequestFailure,
):
  | { readonly kind: "nameTaken" }
  | { readonly kind: "refused"; readonly reason: RefusalReason }
  | RequestFailure {
  if (failure.kind !== "serverError") {
    return failure;
  }
  if (failure.status === CONTENT_TOO_LARGE) {
    return { kind: "refused", reason: "tooLarge" };
  }
  if (failure.status === SERVICE_UNAVAILABLE) {
    return { kind: "refused", reason: "maintenance" };
  }
  if (failure.status !== UNPROCESSABLE) {
    return failure;
  }
  switch (failure.code) {
    case NAME_TAKEN:
      return { kind: "nameTaken" };
    case UNKNOWN_DIRECTORY:
      return { kind: "refused", reason: "gone" };
    case INVALID_NAME:
      return { kind: "refused", reason: "invalidName" };
    case INSUFFICIENT_SPACE:
      return { kind: "refused", reason: "noSpace" };
    case MAINTENANCE_IN_PROGRESS:
      return { kind: "refused", reason: "backup" };
    default:
      return failure;
  }
}

/** The outcome when the directory has the name already, else null. */
function nameTaken(
  failure: RequestFailure,
): { readonly kind: "nameTaken" } | null {
  return isBusinessError(failure, NAME_TAKEN) ? { kind: "nameTaken" } : null;
}

/**
 * The outcome of a refused rename, move, or deletion, or the failure when
 * it is no refusal.
 */
function changeRefusal(
  failure: RequestFailure,
):
  | { readonly kind: "refused"; readonly reason: ChangeRefusalReason }
  | RequestFailure {
  if (failure.kind !== "serverError") {
    return failure;
  }
  if (failure.status === SERVICE_UNAVAILABLE) {
    return { kind: "refused", reason: "maintenance" };
  }
  if (failure.status === FORBIDDEN) {
    return { kind: "refused", reason: "notPermitted" };
  }
  if (failure.status !== UNPROCESSABLE) {
    return failure;
  }
  switch (failure.code) {
    case UNKNOWN_DIRECTORY:
      return { kind: "refused", reason: "gone" };
    case INVALID_NAME:
      return { kind: "refused", reason: "invalidName" };
    case MAINTENANCE_IN_PROGRESS:
      return { kind: "refused", reason: "backup" };
    case MOVE_INTO_OWN_SUBTREE:
      return { kind: "refused", reason: "intoOwnSubtree" };
    default:
      return failure;
  }
}

/** A refused preview is an answer to show, so it is data and no failure. */
function refusedPreview(failure: RequestFailure): RequestResult<{
  readonly kind: "refused";
  readonly reason: ChangeRefusalReason;
}> {
  const outcome = changeRefusal(failure);
  return outcome.kind === "refused"
    ? { kind: "success", data: outcome }
    : outcome;
}
