import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import type {
  ActivityFacade,
  ActivityLogFilter,
} from "../../domain/public-api/activity-facade";

/**
 * Every query of the feature starts with this key, so a change can
 * invalidate them all at once.
 */
export const ACTIVITY_QUERY_KEY = ["activity"] as const;

/**
 * The pages of the technical log for a filter, newest first. The key
 * holds the filter with its resolved times, so older pages are read with
 * the times of the first one, and a changed filter or a quick range
 * resolved anew starts again from the newest entry.
 */
export function logPagesQuery(
  facade: ActivityFacade,
  filter: ActivityLogFilter,
) {
  return infiniteQueryOptions({
    queryKey: [...ACTIVITY_QUERY_KEY, "log", filter],
    queryFn: ({ pageParam }) => facade.log(filter, pageParam),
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
