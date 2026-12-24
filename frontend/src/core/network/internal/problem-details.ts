/**
 * The parts of an error response that ApiProblem carries besides the
 * status, as plain data.
 */
export type ProblemDetails = {
  readonly title: string;
  readonly detail: string;
  readonly code: number | null;
  readonly errors: readonly {
    readonly pointer: string;
    readonly detail: string;
  }[];
  readonly retryAfterSeconds: number | null;
};

/**
 * The problem details of an error response, from its status text, its
 * Retry-After header, and its parsed JSON body. A body that is no problem
 * details, such as an error page of the web server, still gives details
 * with the status text as title, so callers can rely on them.
 */
export function problemDetails(
  statusText: string,
  retryAfter: string | null,
  body: unknown,
): ProblemDetails {
  const details = isObject(body) ? body : {};
  return {
    title: typeof details.title === "string" ? details.title : statusText,
    detail: typeof details.detail === "string" ? details.detail : "",
    code: typeof details.code === "number" ? details.code : null,
    errors: invalidFields(details.errors),
    retryAfterSeconds: retryAfterSeconds(retryAfter),
  };
}

function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidFields(value: unknown): ProblemDetails["errors"] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry: unknown): ProblemDetails["errors"][number][] =>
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
