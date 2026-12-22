import { type LogSearch, parseLogSearch } from "../view-models/log-filter";

/**
 * Validates the filter of the technical log in the address of its page,
 * for the route that shows it. Unknown keys and invalid values are
 * dropped, so they take their default.
 */
export function validateLogSearch(search: Record<string, unknown>): LogSearch {
  return parseLogSearch(search);
}
