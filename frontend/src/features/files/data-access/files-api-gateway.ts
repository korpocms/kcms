import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { LegacyRpcClient } from "../../../core/network/public-api/legacy-clients";
import type {
  ActivityPage,
  ChangeRefusalReason,
  CreateOutcome,
  DirectoryInfo,
  Entry,
  FilesSettings,
  GroupOption,
  Listing,
  MoveOutcome,
  MovePreviewOutcome,
  RefusalReason,
  RenameOutcome,
  SearchPage,
  SetGrantsOutcome,
  SettingsSaveOutcome,
  UploadOutcome,
  Usage,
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
 * the retries become a refused outcome; every other error is thrown.
 */
export function createFilesApiGateway(rpc: LegacyRpcClient): FilesGateway {
  return {
    async list(directoryId): Promise<Listing | null> {
      const body: Body<"v1/files.list"> = { directoryId };
      try {
        return await rpc.call<Schemas["FilesListing"]>("v1/files.list", body);
      } catch (error) {
        if (
          error instanceof ApiProblem &&
          error.status === UNPROCESSABLE &&
          error.code === UNKNOWN_DIRECTORY
        ) {
          return null;
        }
        throw error;
      }
    },
    async search(search): Promise<SearchPage> {
      const body: Body<"v1/files.search"> = search;
      const result = await rpc.call<Schemas["FilesSearchResult"]>(
        "v1/files.search",
        body,
      );
      return {
        entries: result.entries.map((entry) => ({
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
        total: result.total,
      };
    },
    async createDirectory(parentId, name): Promise<CreateOutcome> {
      const body: Body<"v1/files.directory.create"> = { parentId, name };
      try {
        const entry = await rpc.call<Schemas["FilesEntry"]>(
          "v1/files.directory.create",
          body,
        );
        return { kind: "created", entry };
      } catch (error) {
        return refusal(error);
      }
    },
    async upload(directoryId, file, onConflict, onProgress) {
      const meta: Schemas["FilesUploadMeta"] = { directoryId, onConflict };
      try {
        const entry = await rpc.upload<Schemas["FilesEntry"]>(
          "v1/files.upload",
          meta,
          file,
          { ...ONCE, onProgress },
        );
        return { kind: "uploaded", entry } satisfies UploadOutcome;
      } catch (error) {
        return refusal(error);
      }
    },
    async directoryInfo(directoryId): Promise<DirectoryInfo | null> {
      const body: Body<"v1/files.directory.info"> = { directoryId };
      try {
        return await rpc.call<Schemas["FilesDirectoryInfo"]>(
          "v1/files.directory.info",
          body,
        );
      } catch (error) {
        if (
          error instanceof ApiProblem &&
          error.status === UNPROCESSABLE &&
          error.code === UNKNOWN_DIRECTORY
        ) {
          return null;
        }
        throw error;
      }
    },
    async setGrants(directoryId, grants): Promise<SetGrantsOutcome> {
      const body: Body<"v1/files.grants.set"> = { directoryId, grants };
      try {
        const result = await rpc.call<Schemas["FilesGrants"]>(
          "v1/files.grants.set",
          body,
        );
        return { kind: "saved", grants: result.grants };
      } catch (error) {
        if (!(error instanceof ApiProblem)) {
          throw error;
        }
        if (error.status === SERVICE_UNAVAILABLE) {
          return { kind: "refused", reason: "maintenance" };
        }
        if (error.status === UNPROCESSABLE && error.code === UNKNOWN_GROUP) {
          return { kind: "refused", reason: "unknownGroup" };
        }
        if (
          error.status === UNPROCESSABLE &&
          error.code === UNKNOWN_DIRECTORY
        ) {
          return { kind: "refused", reason: "gone" };
        }
        throw error;
      }
    },
    async searchGroups(query): Promise<readonly GroupOption[]> {
      const body: Body<"v1/files.groups.search"> = { query };
      const result = await rpc.call<Schemas["FilesGroupsSearchResult"]>(
        "v1/files.groups.search",
        body,
      );
      return result.groups;
    },
    async rename(id, name): Promise<RenameOutcome> {
      const body: Body<"v1/files.rename"> = { id, name };
      try {
        const entry = await rpc.call<Schemas["FilesEntry"]>(
          "v1/files.rename",
          body,
        );
        return { kind: "renamed", entry };
      } catch (error) {
        return changeRefusal(error);
      }
    },
    async previewMove(ids, targetId): Promise<MovePreviewOutcome> {
      const body: Body<"v1/files.move.preview"> = { ids, targetId };
      try {
        const preview = await rpc.call<Schemas["FilesMovePreview"]>(
          "v1/files.move.preview",
          body,
        );
        return { kind: "preview", preview };
      } catch (error) {
        return refusedOnly(changeRefusal(error), error);
      }
    },
    async move(ids, targetId, onConflict): Promise<MoveOutcome> {
      const body: Body<"v1/files.move"> = { ids, targetId, onConflict };
      try {
        const result = await rpc.call<Schemas["FilesEntries"]>(
          "v1/files.move",
          body,
        );
        return { kind: "moved", entries: result.entries };
      } catch (error) {
        return changeRefusal(error);
      }
    },
    async previewDelete(ids) {
      const body: Body<"v1/files.delete.preview"> = { ids };
      try {
        const preview = await rpc.call<Schemas["FilesDeletePreview"]>(
          "v1/files.delete.preview",
          body,
        );
        return { kind: "preview", ...preview };
      } catch (error) {
        return refusedOnly(changeRefusal(error), error);
      }
    },
    async delete(ids) {
      const body: Body<"v1/files.delete"> = { ids };
      try {
        const result = await rpc.call<Schemas["FilesDeleted"]>(
          "v1/files.delete",
          body,
        );
        return { kind: "deleted", deleted: result.deleted };
      } catch (error) {
        return refusedOnly(changeRefusal(error), error);
      }
    },
    async activity(cursor): Promise<ActivityPage> {
      const body: Body<"v1/files.activity.list"> = { cursor };
      return await rpc.call<Schemas["FilesActivityPage"]>(
        "v1/files.activity.list",
        body,
      );
    },
    async usage(): Promise<Usage> {
      const body: Body<"v1/files.usage"> = {};
      return await rpc.call<Schemas["FilesUsage"]>("v1/files.usage", body);
    },
    async settings(): Promise<FilesSettings> {
      const body: Body<"v1/files.settings.get"> = {};
      return await rpc.call<Schemas["FilesSettings"]>(
        "v1/files.settings.get",
        body,
      );
    },
    async saveSettings(settings): Promise<SettingsSaveOutcome> {
      const body: Body<"v1/files.settings.save"> = settings;
      try {
        await rpc.call<Schemas["FilesSettings"]>(
          "v1/files.settings.save",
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

/**
 * The outcome of a refused change, shared by uploads and new directories;
 * throws what is no refusal.
 */
function refusal(
  error: unknown,
):
  | { readonly kind: "nameTaken" }
  | { readonly kind: "refused"; readonly reason: RefusalReason } {
  if (!(error instanceof ApiProblem)) {
    throw error;
  }
  if (error.status === CONTENT_TOO_LARGE) {
    return { kind: "refused", reason: "tooLarge" };
  }
  if (error.status === SERVICE_UNAVAILABLE) {
    return { kind: "refused", reason: "maintenance" };
  }
  if (error.status !== UNPROCESSABLE) {
    throw error;
  }
  switch (error.code) {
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
      throw error;
  }
}

/**
 * The outcome of a refused rename, move, or deletion; throws what is no
 * refusal.
 */
function changeRefusal(
  error: unknown,
):
  | { readonly kind: "nameTaken" }
  | { readonly kind: "refused"; readonly reason: ChangeRefusalReason } {
  if (!(error instanceof ApiProblem)) {
    throw error;
  }
  if (error.status === SERVICE_UNAVAILABLE) {
    return { kind: "refused", reason: "maintenance" };
  }
  if (error.status === FORBIDDEN) {
    return { kind: "refused", reason: "notPermitted" };
  }
  if (error.status !== UNPROCESSABLE) {
    throw error;
  }
  switch (error.code) {
    case NAME_TAKEN:
      return { kind: "nameTaken" };
    case UNKNOWN_DIRECTORY:
      return { kind: "refused", reason: "gone" };
    case INVALID_NAME:
      return { kind: "refused", reason: "invalidName" };
    case MAINTENANCE_IN_PROGRESS:
      return { kind: "refused", reason: "backup" };
    case MOVE_INTO_OWN_SUBTREE:
      return { kind: "refused", reason: "intoOwnSubtree" };
    default:
      throw error;
  }
}

/**
 * The refusal of an operation that never answers a taken name; throws
 * the error when it did.
 */
function refusedOnly(
  outcome: ReturnType<typeof changeRefusal>,
  error: unknown,
): { readonly kind: "refused"; readonly reason: ChangeRefusalReason } {
  if (outcome.kind === "nameTaken") {
    throw error;
  }
  return outcome;
}
