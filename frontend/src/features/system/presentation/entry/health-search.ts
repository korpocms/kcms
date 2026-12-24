import {
  type HealthSearch,
  parseHealthSearch,
} from "../view-models/health-range";

/**
 * Validates the range of the Health page in the address of its page, for
 * the route that shows it. Unknown keys and values are dropped, so the
 * range takes its default.
 */
export function validateHealthSearch(
  search: Record<string, unknown>,
): HealthSearch {
  return parseHealthSearch(search);
}
