import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  CreateOutcome,
  Entry,
  Listing,
  RefusalReason,
  UploadOutcome,
} from "../domain/model/files";
import type { FilesGateway } from "../domain/ports/files-gateway";
import type { components, operations } from "./files-api-types";

/** The operations that take JSON; an upload takes multipart/form-data. */
type JsonOperation = "v1/files.list" | "v1/files.directory.create";
type Body<Operation extends JsonOperation> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const CONTENT_TOO_LARGE = 413;
const UNPROCESSABLE = 422;
const SERVICE_UNAVAILABLE = 503;

/** The FilesErrorCode of the Files API spec. */
const UNKNOWN_DIRECTORY = 1;
const INVALID_NAME = 2;
const NAME_TAKEN = 3;
const INSUFFICIENT_SPACE = 4;
const MAINTENANCE_IN_PROGRESS = 5;

/** The address below which the files' content is delivered. */
const CONTENT_PATH = "/content/files";

/**
 * The FilesGateway on the Files operations of the API. Business errors,
 * a file too large for the host, and a pause for an update that outlasts
 * the retries become a refused outcome; every other error is thrown.
 */
export function createFilesApiGateway(rpc: RpcClient): FilesGateway {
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
          onProgress,
        );
        return { kind: "uploaded", entry } satisfies UploadOutcome;
      } catch (error) {
        return refusal(error);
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
