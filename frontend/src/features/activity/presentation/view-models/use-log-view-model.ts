import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type {
  ActivityFacade,
  ActivityLogEntry,
} from "../../domain/public-api/activity-facade";
import type {
  LogFilterBar,
  LogMore,
  LogRow,
  LogState,
} from "../views/log-view";
import {
  isCorrelation,
  LOG_LEVELS,
  type LogFilterValues,
  type LogSearch,
  logFilterValues,
  logSearchOf,
} from "./log-filter";
import { logChannelsQuery, logPagesQuery } from "./log-queries";

/**
 * The state and actions of the technical log: its filter, which the
 * address of the page holds, its entries page by page, newest first,
 * loading older pages, and loading them all anew. A changed filter
 * starts again from the newest entry.
 */
export function useLogViewModel(
  facade: ActivityFacade,
  search: LogSearch,
  onSearchChange: (search: LogSearch) => void,
) {
  // The day the page was opened, so the default range stays the same
  // while it is open.
  const [today] = useState(() => new Date());
  const values = logFilterValues(search, today);
  const pages = useInfiniteQuery(logPagesQuery(facade, values));
  const channels = useQuery(logChannelsQuery(facade));
  const correlation = useCorrelationDraft(values.correlation);

  const change = (changed: Partial<LogFilterValues>): void => {
    onSearchChange(logSearchOf({ ...values, ...changed }, today));
  };

  const more: LogMore = pages.isFetchNextPageError
    ? "failed"
    : pages.isFetchingNextPage
      ? "loading"
      : pages.hasNextPage
        ? "available"
        : "none";
  const rows = pages.data?.pages.flatMap((page) => page.entries.map(row)) ?? [];
  const filter: LogFilterBar = {
    minLevel: values.minLevel,
    channel: values.channel,
    channels: channelChoices(channels.data ?? [], values.channel),
    from: values.from,
    to: values.to,
    correlation: correlation.text,
    correlationError: correlation.valid ? "none" : "malformed",
  };
  const state: LogState = {
    filter,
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
    onMinLevelChange: (value: string) => {
      const minLevel = LOG_LEVELS.find((level) => level === value);
      if (minLevel !== undefined) {
        change({ minLevel });
      }
    },
    onChannelChange: (channel: string) => change({ channel }),
    onFromChange: (from: string) => change({ from }),
    onToChange: (to: string) => change({ to }),
    onCorrelationChange: (text: string) => {
      correlation.edit(text);
      // Only a complete ID filters; an incomplete one shows its error
      // and leaves the list as it is.
      if (text === "" || isCorrelation(text)) {
        change({ correlation: text });
      }
    },
    onReset: () => {
      correlation.edit("");
      onSearchChange({});
    },
  };
}

/**
 * The text of the correlation field. It follows the address, such as
 * after going back, and keeps an incomplete ID the user is typing,
 * which the address never holds.
 */
function useCorrelationDraft(committed: string) {
  const [draft, setDraft] = useState({ text: committed, committed });
  // Adjusts the state while rendering when the address changed, as React
  // recommends instead of an effect.
  const current =
    draft.committed === committed ? draft : { text: committed, committed };
  if (current !== draft) {
    setDraft(current);
  }
  return {
    text: current.text,
    valid: current.text === "" || isCorrelation(current.text),
    edit: (text: string) => setDraft({ text, committed }),
  };
}

/**
 * The channels to choose from: those of the stored entries, and the
 * chosen one even before they are loaded or when no entry has it.
 */
function channelChoices(
  stored: readonly string[],
  chosen: string,
): readonly string[] {
  return chosen === "" || stored.includes(chosen)
    ? stored
    : [chosen, ...stored];
}

function row(entry: ActivityLogEntry): LogRow {
  return {
    id: String(entry.id),
    time: entry.time,
    level: entry.level,
    channel: entry.channel,
    message: entry.message,
    actor: actor(entry.actor),
  };
}

/**
 * Who caused an entry. A user without a name was deleted.
 */
function actor(who: ActivityLogEntry["actor"]): LogRow["actor"] {
  if (who === null) {
    return { kind: "system" };
  }
  return who.name === null
    ? { kind: "deleted" }
    : { kind: "user", name: who.name };
}
