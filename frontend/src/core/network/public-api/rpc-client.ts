import { type JsonResponse, postJson } from "../internal/post-json";
import { postMultipart } from "../internal/post-multipart";
import { ApiProblem, ApiUnreachable, type InvalidField } from "./api-problem";

/**
 * Calls operations of the first-party API (ADR 032). Feature data access
 * adapters receive it and type each operation with the types generated
 * from the spec (ADR 029).
 */
export type RpcClient = {
  /**
   * Sends body to POST /api/<operation>, such as "v1/access.login", and
   * returns the JSON response. Rejects with ApiProblem for an error
   * response and with ApiUnreachable when the API cannot be reached or
   * answers without JSON. While the installation is paused for an update
   * (503), it waits for Retry-After and tries again a few times
   * (ADR 018).
   */
  call<Response>(operation: string, body: object): Promise<Response>;
  /**
   * Sends file to an upload operation as multipart/form-data: meta as
   * JSON in the field "meta", the file in the field "file". Reports the
   * bytes sent so far to onProgress. Answers, rejects, and retries while
   * the installation is paused like call(); a retry sends the file again.
   */
  upload<Response>(
    operation: string,
    meta: object,
    file: File,
    onProgress?: (sent: number, total: number) => void,
  ): Promise<Response>;
  /**
   * Sends several files to an upload operation like upload(): meta as
   * JSON in the field "meta", the files in the fields "file0", "file1",
   * and so on, in their order. Sends no file field for an empty list.
   */
  uploadFiles<Response>(
    operation: string,
    meta: object,
    files: readonly File[],
    onProgress?: (sent: number, total: number) => void,
  ): Promise<Response>;
};

/**
 * How the client retries while the installation is paused for an update.
 */
export type MaintenanceRetry = {
  /** Retries after the first attempt before the 503 is passed on. */
  readonly attempts: number;
  /** The wait when the response has no usable Retry-After header. */
  readonly defaultDelaySeconds: number;
  /** The longest wait, whatever Retry-After says. */
  readonly maximumDelaySeconds: number;
  /** Waits; replaced in tests. */
  readonly sleep: (seconds: number) => Promise<void>;
};

/**
 * The pause is short, typically seconds (ADR 018): up to five retries,
 * each after Retry-After, at most ten seconds apart.
 */
export const defaultMaintenanceRetry: MaintenanceRetry = {
  attempts: 5,
  defaultDelaySeconds: 2,
  maximumDelaySeconds: 10,
  sleep: (seconds) =>
    new Promise((resolve) => {
      setTimeout(resolve, seconds * 1000);
    }),
};

const SERVICE_UNAVAILABLE = 503;

/**
 * The client for the API of this installation, below /api/ of the same
 * origin. It sends the session cookie, which only the browser can read.
 */
export function createRpcClient(
  retry: MaintenanceRetry = defaultMaintenanceRetry,
  send: (url: string, body: object) => Promise<JsonResponse> = postJson,
  sendForm: (
    url: string,
    form: FormData,
    onProgress?: (sent: number, total: number) => void,
  ) => Promise<JsonResponse> = postMultipart,
): RpcClient {
  return {
    call<Response>(operation: string, body: object): Promise<Response> {
      return answer<Response>(retry, operation, (url) => send(url, body));
    },
    upload<Response>(
      operation: string,
      meta: object,
      file: File,
      onProgress?: (sent: number, total: number) => void,
    ): Promise<Response> {
      return answer<Response>(retry, operation, (url) => {
        const form = new FormData();
        form.append("meta", JSON.stringify(meta));
        form.append("file", file, file.name);
        return sendForm(url, form, onProgress);
      });
    },
    uploadFiles<Response>(
      operation: string,
      meta: object,
      files: readonly File[],
      onProgress?: (sent: number, total: number) => void,
    ): Promise<Response> {
      return answer<Response>(retry, operation, (url) => {
        const form = new FormData();
        form.append("meta", JSON.stringify(meta));
        files.forEach((file, index) => {
          form.append(`file${index}`, file, file.name);
        });
        return sendForm(url, form, onProgress);
      });
    },
  };
}

/**
 * Sends a request to POST /api/<operation> until it is answered: returns
 * the JSON of a success, rejects with the problem of an error, and sends
 * it again while the installation is paused for an update.
 */
async function answer<Response>(
  retry: MaintenanceRetry,
  operation: string,
  send: (url: string) => Promise<JsonResponse>,
): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const response = await sendOrFail(send, operation);
    if (response.status >= 200 && response.status < 300) {
      if (response.body === null) {
        throw new ApiUnreachable(
          `${operation} answered ${response.status} without JSON`,
        );
      }
      return response.body as Response;
    }
    const problem = problemOf(response);
    if (problem.status !== SERVICE_UNAVAILABLE || attempt >= retry.attempts) {
      throw problem;
    }
    // The installation is paused for an update and has not handled the
    // request, so sending it again is safe (ADR 018).
    await retry.sleep(
      Math.min(
        problem.retryAfterSeconds ?? retry.defaultDelaySeconds,
        retry.maximumDelaySeconds,
      ),
    );
  }
}

async function sendOrFail(
  send: (url: string) => Promise<JsonResponse>,
  operation: string,
): Promise<JsonResponse> {
  try {
    return await send(`/api/${operation}`);
  } catch (error) {
    throw new ApiUnreachable(`${operation} could not be sent`, {
      cause: error,
    });
  }
}

/**
 * The problem details of an error response. A body that is no problem
 * details, such as an error page of the web server, still gives an
 * ApiProblem with the status, so callers can rely on it.
 */
function problemOf(response: JsonResponse): ApiProblem {
  const details = isObject(response.body) ? response.body : {};
  return new ApiProblem({
    status: response.status,
    title:
      typeof details.title === "string" ? details.title : response.statusText,
    detail: typeof details.detail === "string" ? details.detail : "",
    code: typeof details.code === "number" ? details.code : null,
    errors: invalidFields(details.errors),
    retryAfterSeconds: retryAfterSeconds(response.retryAfter),
  });
}

function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidFields(value: unknown): readonly InvalidField[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry: unknown): InvalidField[] =>
    isObject(entry) &&
    typeof entry.pointer === "string" &&
    typeof entry.detail === "string"
      ? [{ pointer: entry.pointer, detail: entry.detail }]
      : [],
  );
}

/**
 * The seconds of a Retry-After header. The API sends whole seconds; an
 * HTTP date, which RFC 9110 allows as well, is converted.
 */
function retryAfterSeconds(header: string | null): number | null {
  const value = header?.trim() ?? "";
  if (value === "") {
    return null;
  }
  if (/^\d+$/.test(value)) {
    return Number.parseInt(value, 10);
  }
  const date = Date.parse(value);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}
