import type {
  InvalidField,
  ServerError,
} from "../../result/public-api/request-result";
import type { Attempt } from "./perform-request";

/**
 * The attempt an error response makes, from its status, its headers, and
 * its parsed JSON body. A body that is no problem details, such as an
 * error page of the web server, still gives details with the status text
 * as title, so callers can rely on them.
 */
export function failedAttempt(
  response: {
    readonly status: number;
    readonly statusText: string;
    readonly header: (name: string) => string | null;
  },
  body: unknown,
): Attempt<never> {
  const details = isObject(body) ? body : {};
  const error: ServerError = {
    kind: "serverError",
    status: response.status,
    code: typeof details.code === "number" ? details.code : null,
    title:
      typeof details.title === "string" ? details.title : response.statusText,
    detail: typeof details.detail === "string" ? details.detail : "",
    errors: invalidFields(details.errors),
    retryAfterSeconds: retryAfterSeconds(response.header("Retry-After")),
  };
  return {
    result: error,
    isMarkedRetryable:
      response.header("X-Is-Retryable")?.trim().toLowerCase() === "true",
  };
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
