import { parseJson } from "./parse-json";
import type { JsonResponse } from "./post-json";

/**
 * Sends form as multipart/form-data to url with POST and reads the JSON
 * answer, reporting the bytes sent so far. Uses XMLHttpRequest because
 * fetch reports no upload progress. Next to postJson and getFile, this is
 * the only place of the frontend that sends HTTP requests (ARCH-12).
 * Rejects only when no complete response arrives, such as when the
 * network is down or the signal aborts.
 */
export function postMultipart(
  url: string,
  form: FormData,
  signal: AbortSignal,
  onProgress?: (sent: number, total: number) => void,
): Promise<JsonResponse> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    // The browser sets Content-Type with the multipart boundary itself.
    request.setRequestHeader(
      "Accept",
      "application/json, application/problem+json",
    );
    // A same-origin request sends the HttpOnly session cookie (ADR 030).
    request.responseType = "text";
    if (onProgress !== undefined) {
      request.upload.addEventListener("progress", (event) => {
        if (event.lengthComputable) {
          onProgress(event.loaded, event.total);
        }
      });
    }
    request.addEventListener("load", () => {
      resolve({
        status: request.status,
        statusText: request.statusText,
        header: (name) => request.getResponseHeader(name),
        body: parseJson(request.responseText),
      });
    });
    const fail = (reason: string) => () => {
      reject(new TypeError(`The upload to ${url} ${reason}`));
    };
    request.addEventListener("error", fail("failed"));
    request.addEventListener("abort", fail("was aborted"));
    const abort = () => request.abort();
    signal.addEventListener("abort", abort);
    // After load, error, and abort alike.
    request.addEventListener("loadend", () => {
      signal.removeEventListener("abort", abort);
    });
    request.send(form);
  });
}
