/**
 * A request field the API rejected, with the JSON pointer to it in the
 * request body (ADR 032).
 */
export type InvalidField = {
  readonly pointer: string;
  readonly detail: string;
};

/**
 * An error response of the API in the problem details format of RFC 9457
 * (ADR 032). The status says what went wrong technically; code names a
 * business error (422) the caller handles specially; errors lists the
 * invalid fields of a 400; retryAfterSeconds is the Retry-After header of
 * a 429 or 503. title and detail are for people and never parsed; a view
 * may show the detail where the spec says it explains the problem, such
 * as the reason a mail server gave.
 */
export class ApiProblem extends Error {
  readonly status: number;
  readonly detail: string;
  readonly code: number | null;
  readonly errors: readonly InvalidField[];
  readonly retryAfterSeconds: number | null;

  constructor(problem: {
    readonly status: number;
    readonly title: string;
    readonly detail: string;
    readonly code: number | null;
    readonly errors: readonly InvalidField[];
    readonly retryAfterSeconds: number | null;
  }) {
    super(`${problem.status} ${problem.title}`);
    this.name = "ApiProblem";
    this.status = problem.status;
    this.detail = problem.detail;
    this.code = problem.code;
    this.errors = problem.errors;
    this.retryAfterSeconds = problem.retryAfterSeconds;
  }
}

/**
 * The API could not be reached, or it answered with something that is not
 * the JSON the API sends, such as an error page of the web server.
 */
export class ApiUnreachable extends Error {
  constructor(message: string, options?: { readonly cause: unknown }) {
    super(message, options);
    this.name = "ApiUnreachable";
  }
}
