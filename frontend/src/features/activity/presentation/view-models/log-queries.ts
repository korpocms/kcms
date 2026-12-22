import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import type { ActivityFacade } from "../../domain/public-api/activity-facade";
import { activityLogFilter, type LogFilterValues } from "./log-filter";

/**
 * Every query of the feature starts with this key, so a change can
 * invalidate them all at once.
 */
export const ACTIVITY_QUERY_KEY = ["activity"] as const;

/**
 * The pages of the technical log for a filter, newest first. The key
 * holds the filter as text, so the same filter reads the same pages and
 * a changed one starts again from the newest entry.
 */
export function logPagesQuery(facade: ActivityFacade, values: LogFilterValues) {
  return infiniteQueryOptions({
    queryKey: [...ACTIVITY_QUERY_KEY, "log", values],
    queryFn: ({ pageParam }) =>
      facade.log(activityLogFilter(values), pageParam),
    initialPageParam: null as number | null,
    getNextPageParam: (page) => page.next,
  });
}

/** The channels of the stored entries, the choices of the channel filter. */
export function logChannelsQuery(facade: ActivityFacade) {
  return queryOptions({
    queryKey: [...ACTIVITY_QUERY_KEY, "channels"],
    queryFn: () => facade.channels(),
  });
}
