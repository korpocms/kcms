/**
 * What a request to this installation came to: the data, or the reason
 * there is none (ADR 051). Failures are plain values, so one switch over
 * kind covers the data and every failure (ADR 037).
 */
export type RequestResult<Data> = Success<Data> | RequestFailure;

export type Success<Data> = {
  readonly kind: "success";
  readonly data: Data;
};

export type RequestFailure =
  | ServerError
  /** No answer in time. The server may have handled the request. */
  | { readonly kind: "timeout" }
  /** The connection failed. The server may have handled the request. */
  | { readonly kind: "unreachable" }
  /** The answer was not the JSON the API sends. */
  | { readonly kind: "invalidResponse" }
  /** The app cancelled the request itself. */
  | { readonly kind: "cancelled" };

/**
 * An error response in the problem details format of RFC 9457 (ADR 032).
 * The status says what went wrong technically; code names a business
 * error (422) the caller handles specially; errors lists the invalid
 * fields of a 400; retryAfterSeconds is the Retry-After header. title and
 * detail are for people and never parsed; a view may show the detail
 * where the spec says it explains the problem, such as the reason a mail
 * server gave.
 */
export type ServerError = {
  readonly kind: "serverError";
  readonly status: number;
  readonly code: number | null;
  readonly title: string;
  readonly detail: string;
  readonly errors: readonly InvalidField[];
  readonly retryAfterSeconds: number | null;
};

/**
 * A request field the API rejected, with the JSON pointer to it in the
 * request body (ADR 032).
 */
export type InvalidField = {
  readonly pointer: string;
  readonly detail: string;
};
