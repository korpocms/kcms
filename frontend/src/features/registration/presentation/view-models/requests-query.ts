/**
 * The query key of the pending requests. The request administration and
 * the count in the navigation share it, so a decision updates both.
 */
export const REQUESTS_QUERY_KEY = ["registration", "requests"] as const;

/**
 * The query key of the archived requests, apart from the open ones so the
 * count in the navigation never sees them.
 */
export const ARCHIVED_REQUESTS_QUERY_KEY = [
  "registration",
  "archived-requests",
] as const;
