import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import type {
  ActivityFacade,
  ActivityLogEntry,
  ActivityLogFilter,
} from "../../domain/public-api/activity-facade";
import type { LogMore, LogRow, LogState } from "../views/log-view";

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;

/** How many days back the log shows by default. */
const DEFAULT_DAYS = 7;

/**
 * The filter the log starts with: warnings and more severe entries of
 * the last seven days. It is one value, so it can later come from the
 * address of the page.
 */
export function defaultLogFilter(now: Date): ActivityLogFilter {
  return {
    minLevel: "warning",
    channel: null,
    from: new Date(now.getTime() - DEFAULT_DAYS * DAY_MILLISECONDS),
    to: null,
    correlation: null,
  };
}

/**
 * The state and actions of the technical log: its entries page by page,
 * newest first, loading older pages, and loading them all anew.
 */
export function useLogViewModel(facade: ActivityFacade) {
  // Fixed while the page is open, so a page that loads later reads the
  // same range as the first.
  const [filter] = useState<ActivityLogFilter>(() =>
    defaultLogFilter(new Date()),
  );
  const pages = useInfiniteQuery({
    queryKey: ["activity", "log", filter],
    queryFn: ({ pageParam }) => facade.log(filter, pageParam),
    initialPageParam: null as number | null,
    getNextPageParam: (page) => page.next,
  });

  const more: LogMore = pages.isFetchNextPageError
    ? "failed"
    : pages.isFetchingNextPage
      ? "loading"
      : pages.hasNextPage
        ? "available"
        : "none";
  const rows = pages.data?.pages.flatMap((page) => page.entries.map(row)) ?? [];
  const state: LogState = {
    list: pages.isPending
      ? { kind: "loading" }
      : pages.isError && !pages.isFetchNextPageError
        ? { kind: "failed", retry: pages.isRefetching ? "pending" : "enabled" }
        : rows.length === 0
          ? { kind: "empty" }
          : { kind: "loaded", rows, more },
  };
  const refresh = () => {
    void pages.refetch();
  };

  return {
    state,
    onRefresh: refresh,
    onRetry: refresh,
    onLoadMore: () => {
      if (!pages.isFetchingNextPage) {
        void pages.fetchNextPage();
      }
    },
  };
}

function row(entry: ActivityLogEntry): LogRow {
  return {
    id: String(entry.id),
    time: entry.time,
    level: entry.level,
    channel: entry.channel,
    message: entry.message,
    actor:
      entry.actor === null
        ? { kind: "system" }
        : { kind: "user", id: entry.actor },
  };
}
