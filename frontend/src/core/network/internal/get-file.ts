/**
 * A response as the file client needs it: the status, the headers, and
 * the body as a blob.
 */
export type FileResponse = {
  readonly status: number;
  readonly statusText: string;
  readonly headers: Headers;
  readonly body: Blob;
};

/**
 * Sends GET to url and reads the answer as a blob. With postJson and
 * postMultipart, this is the only place of the frontend that sends HTTP
 * requests (ARCH-12). Rejects only when no complete response arrives,
 * such as when the network is down or the signal aborts.
 */
export async function getFile(
  url: string,
  signal: AbortSignal,
): Promise<FileResponse> {
  const response = await fetch(url, {
    method: "GET",
    // The session cookie is HttpOnly and same-origin (ADR 030).
    credentials: "same-origin",
    signal,
  });
  return {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
    body: await response.blob(),
  };
}
