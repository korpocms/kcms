import { parseJson } from "./parse-json";

/**
 * A response as the RPC client needs it: the status, the headers, and the
 * parsed JSON body, or null if the body is no JSON.
 */
export type JsonResponse = {
  readonly status: number;
  readonly statusText: string;
  /** The value of a response header, or null if it is missing. */
  readonly header: (name: string) => string | null;
  readonly body: unknown;
};

/**
 * Sends body as JSON to url with POST and reads the JSON answer. With
 * postMultipart for uploads and getFile for downloads, this is the only
 * place of the frontend that sends HTTP requests (ARCH-12). Rejects only
 * when no complete response arrives, such as when the network is down or
 * the signal aborts.
 */
export async function postJson(
  url: string,
  body: object,
  signal: AbortSignal,
): Promise<JsonResponse> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/json, application/problem+json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    // The session cookie is HttpOnly and same-origin (ADR 030).
    credentials: "same-origin",
    signal,
  });
  // Read as text first: json() would mix up an answer that breaks off
  // with one that is no JSON.
  const text = await response.text();
  return {
    status: response.status,
    statusText: response.statusText,
    header: (name) => response.headers.get(name),
    body: parseJson(text),
  };
}
