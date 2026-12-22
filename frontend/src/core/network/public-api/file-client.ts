import { type FileResponse, getFile } from "../internal/get-file";
import { problemDetails } from "../internal/problem-details";
import { ApiProblem, ApiUnreachable } from "./api-problem";
import { defaultMaintenanceRetry, type MaintenanceRetry } from "./rpc-client";

/**
 * A file the installation delivered: its bytes, the name the server
 * gave it, and the headers of the response.
 */
export type DownloadedFile = {
  readonly blob: Blob;
  /** From Content-Disposition, or the last segment of the path. */
  readonly fileName: string;
  readonly headers: Headers;
};

/**
 * Downloads files that the installation delivers below /content/
 * (ADR 041), such as exports.
 */
export type FileClient = {
  /**
   * Sends GET to path, such as "/content/activity/kcms-log-x.jsonl?…",
   * with the session cookie, and returns the file. Rejects with
   * ApiProblem for an error response and with ApiUnreachable when the
   * installation cannot be reached. While the installation is paused for
   * an update (503), it waits for Retry-After and tries again a few times
   * (ADR 018), like the RPC client.
   */
  download(path: string): Promise<DownloadedFile>;
};

const SERVICE_UNAVAILABLE = 503;

/**
 * The client for files of this installation on the same origin. It
 * sends the session cookie, which only the browser can read.
 */
export function createFileClient(
  retry: MaintenanceRetry = defaultMaintenanceRetry,
  get: (url: string) => Promise<FileResponse> = getFile,
): FileClient {
  return {
    async download(path: string): Promise<DownloadedFile> {
      for (let attempt = 0; ; attempt++) {
        const response = await getOrFail(get, path);
        if (response.status >= 200 && response.status < 300) {
          return {
            blob: response.body,
            fileName: fileNameOf(response.headers, path),
            headers: response.headers,
          };
        }
        const problem = new ApiProblem({
          status: response.status,
          ...problemDetails(
            response.statusText,
            response.headers.get("Retry-After"),
            await problemBody(response),
          ),
        });
        if (
          problem.status !== SERVICE_UNAVAILABLE ||
          attempt >= retry.attempts
        ) {
          throw problem;
        }
        // GET changes nothing, so asking again is safe (ADR 041).
        await retry.sleep(
          Math.min(
            problem.retryAfterSeconds ?? retry.defaultDelaySeconds,
            retry.maximumDelaySeconds,
          ),
        );
      }
    },
  };
}

async function getOrFail(
  get: (url: string) => Promise<FileResponse>,
  path: string,
): Promise<FileResponse> {
  try {
    return await get(path);
  } catch (error) {
    throw new ApiUnreachable(`${path} could not be fetched`, {
      cause: error,
    });
  }
}

/** The JSON of an error response, or null if it is no JSON. */
async function problemBody(response: FileResponse): Promise<unknown> {
  try {
    return JSON.parse(await response.body.text());
  } catch {
    return null;
  }
}

/**
 * The file name of Content-Disposition (RFC 6266): filename* in UTF-8
 * first, then filename, else the last segment of the path.
 */
function fileNameOf(headers: Headers, path: string): string {
  const disposition = headers.get("Content-Disposition") ?? "";
  const extended = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(disposition);
  const utf8 = decoded(extended?.[1]?.trim() ?? "");
  if (utf8 !== "") {
    return utf8;
  }
  const plain = /filename\s*=\s*(?:"([^"]*)"|([^;]+))/i.exec(disposition);
  const name = plain?.[1] ?? plain?.[2]?.trim();
  if (name !== undefined && name !== "") {
    return name;
  }
  const segment = path.split("?")[0]?.split("/").pop() ?? "";
  return decoded(segment) || "download";
}

/** Percent-encoded text decoded, or empty text if it is malformed. */
function decoded(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return "";
  }
}
