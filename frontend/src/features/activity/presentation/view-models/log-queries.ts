import {
  definePagedRead,
  defineRead,
} from "../../../../core/query/public-api/read";
import type {
  ActivityFacade,
  ActivityLogFilter,
} from "../../domain/public-api/activity-facade";

/**
 * Every read of the feature starts with this key, so a change can
 * invalidate them all at once.
 */
export const ACTIVITY_QUERY_KEY = ["activity"] as const;

/**
 * The pages of the technical log for a filter, newest first. The key
 * holds the filter with its resolved times, so older pages are read with
 * the times of the first one, and a changed filter or a quick range
 * resolved anew starts again from the newest entry.
 */
export function logPagesRead(
  facade: ActivityFacade,
  filter: ActivityLogFilter,
) {
  return definePagedRead({
    key: [...ACTIVITY_QUERY_KEY, "log", filter],
    run: (before, signal) => facade.log(filter, before, signal),
    first: null as number | null,
    next: (page) => page.next,
  });
}

/** The channels of the stored entries, the choices of the channel filter. */
export function logChannelsRead(facade: ActivityFacade) {
  return defineRead({
    key: [...ACTIVITY_QUERY_KEY, "channels"],
    run: (signal) => facade.channels(signal),
  });
}
