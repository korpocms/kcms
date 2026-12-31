import type { RequestResult } from "../../result/public-api/request-result";
import { failedAttempt } from "../internal/failed-attempt";
import type { Attempt, PerformRequest } from "../internal/perform-request";
import type { JsonResponse, postJson } from "../internal/post-json";
import type { postMultipart } from "../internal/post-multipart";
import {
  type CallOptions,
  DEFAULT_RETRIES,
  DEFAULT_TIMEOUT_SECONDS,
  RequestPriority,
  type TransferOptions,
} from "./request-options";

/**
 * Calls operations of the first-party API (ADR 032). Feature data access
 * adapters receive it and type each operation with the types generated
 * from the spec (ADR 029). No method ever rejects: everything that can go
 * wrong is a failure of the result (ADR 037).
 */
export type RpcClient = {
  /**
   * Sends body to POST /api/<operation>, such as "v1/access.login", and
   * returns the JSON response. Waits for a free slot first, sends the
   * request again where that is safe, and waits while the installation is
   * paused for an update (ADR 051).
   */
  call<Response>(
    operation: string,
    body: object,
    options?: CallOptions,
  ): Promise<RequestResult<Response>>;
  /**
   * Sends file to an upload operation as multipart/form-data: meta as
   * JSON in the field "meta", the file in the field "file". Otherwise
   * like call().
   */
  upload<Response>(
    operation: string,
    meta: object,
    file: File,
    options?: TransferOptions,
  ): Promise<RequestResult<Response>>;
  /**
   * Sends several files to an upload operation like upload(): meta as
   * JSON in the field "meta", the files in the fields "file0", "file1",
   * and so on, in their order. Sends no file field for an empty list.
   */
  uploadFiles<Response>(
    operation: string,
    meta: object,
    files: readonly File[],
    options?: TransferOptions,
  ): Promise<RequestResult<Response>>;
};

/**
 * The client for the API of this installation, below /api/ of the same
 * origin. It sends the session cookie, which only the browser can read.
 */
export function createRpcClient(
  perform: PerformRequest,
  send: typeof postJson,
  sendForm: typeof postMultipart,
): RpcClient {
  function transfer<Response>(
    operation: string,
    form: FormData,
    options: TransferOptions,
  ): Promise<RequestResult<Response>> {
    return perform(
      {
        priority: RequestPriority.Transfer,
        isTransfer: true,
        retries: options.retries ?? DEFAULT_RETRIES,
        timeoutSeconds: options.timeoutSeconds,
        onStart: options.onStart,
      },
      async (signal) =>
        attemptOf<Response>(
          await sendForm(
            addressOf(operation),
            form,
            signal,
            options.onProgress,
          ),
        ),
    );
  }
  return {
    call<Response>(
      operation: string,
      body: object,
      options: CallOptions = {},
    ): Promise<RequestResult<Response>> {
      return perform(
        {
          priority: options.priority ?? RequestPriority.Default,
          isTransfer: false,
          retries: options.retries ?? DEFAULT_RETRIES,
          timeoutSeconds: options.timeoutSeconds ?? DEFAULT_TIMEOUT_SECONDS,
          signal: options.signal,
          returnsUpdatePause: options.returnsUpdatePause,
        },
        async (signal) =>
          attemptOf<Response>(await send(addressOf(operation), body, signal)),
      );
    },
    upload<Response>(
      operation: string,
      meta: object,
      file: File,
      options: TransferOptions = {},
    ): Promise<RequestResult<Response>> {
      const form = formWith(meta);
      form.append("file", file, file.name);
      return transfer<Response>(operation, form, options);
    },
    uploadFiles<Response>(
      operation: string,
      meta: object,
      files: readonly File[],
      options: TransferOptions = {},
    ): Promise<RequestResult<Response>> {
      const form = formWith(meta);
      files.forEach((file, index) => {
        form.append(`file${index}`, file, file.name);
      });
      return transfer<Response>(operation, form, options);
    },
  };
}

function addressOf(operation: string): string {
  return `/api/${operation}`;
}

function formWith(meta: object): FormData {
  const form = new FormData();
  form.append("meta", JSON.stringify(meta));
  return form;
}

function attemptOf<Response>(response: JsonResponse): Attempt<Response> {
  if (response.status < 200 || response.status >= 300) {
    return failedAttempt(response, response.body);
  }
  return {
    result:
      response.body === null
        ? { kind: "invalidResponse" }
        : { kind: "success", data: response.body as Response },
    isMarkedRetryable: false,
  };
}
