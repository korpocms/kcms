import type { RequestResult } from "../../result/public-api/request-result";
import { failedAttempt } from "../internal/failed-attempt";
import type { FileResponse, getFile } from "../internal/get-file";
import { parseJson } from "../internal/parse-json";
import type { PerformRequest } from "../internal/perform-request";
import {
  DEFAULT_RETRIES,
  RequestPriority,
  type TransferOptions,
} from "./request-options";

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
 * (ADR 041), such as exports. Never rejects, like the RPC client.
 */
export type FileClient = {
  /**
   * Sends GET to path, such as "/content/activity/kcms-log-x.jsonl?…",
   * with the session cookie, and returns the file. Shares its slots with
   * the RPC client and repeats requests like it (ADR 051).
   */
  download(
    path: string,
    options?: TransferOptions,
  ): Promise<RequestResult<DownloadedFile>>;
};

/**
 * The client for files of this installation on the same origin. It
 * sends the session cookie, which only the browser can read.
 */
export function createFileClient(
  perform: PerformRequest,
  get: typeof getFile,
): FileClient {
  return {
    download(
      path: string,
      options: TransferOptions = {},
    ): Promise<RequestResult<DownloadedFile>> {
      return perform(
        {
          priority: RequestPriority.Transfer,
          isTransfer: true,
          retries: options.retries ?? DEFAULT_RETRIES,
          timeoutSeconds: options.timeoutSeconds,
          onStart: options.onStart,
        },
        async (signal) => {
          const response = await get(path, signal);
          if (response.status < 200 || response.status >= 300) {
            return failedAttempt(
              {
                status: response.status,
                statusText: response.statusText,
                header: (name) => response.headers.get(name),
              },
              await problemBody(response),
            );
          }
          return {
            result: {
              kind: "success",
              data: {
                blob: response.body,
                fileName: fileNameOf(response.headers, path),
                headers: response.headers,
              },
            },
            isMarkedRetryable: false,
          };
        },
      );
    },
  };
}

/** The JSON of an error response, or null if it is no JSON. */
async function problemBody(response: FileResponse): Promise<unknown> {
  return parseJson(await response.body.text());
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
