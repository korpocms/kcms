/**
 * A response as the RPC client needs it: the status, the Retry-After
 * header, and the parsed JSON body, or null if the body is no JSON.
 */
export type JsonResponse = {
  readonly status: number;
  readonly statusText: string;
  readonly retryAfter: string | null;
  readonly body: unknown;
};

/**
 * Sends body as JSON to url with POST and reads the JSON answer. With
 * postMultipart for uploads, this is the only place of the frontend that
 * sends HTTP requests (ARCH-12).
 * Rejects only when no response arrives, such as when the network is
 * down.
 */
export async function postJson(
  url: string,
  body: object,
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
  });
  let json: unknown = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }
  return {
    status: response.status,
    statusText: response.statusText,
    retryAfter: response.headers.get("Retry-After"),
    body: json,
  };
}
