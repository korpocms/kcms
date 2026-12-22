import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type {
  ActivityFacade,
  ActivityLogEntry,
} from "../../domain/public-api/activity-facade";
import type {
  LogDetailItem,
  LogExportState,
  LogFilterBar,
  LogMore,
  LogRow,
  LogState,
  LogUserActor,
} from "../views/log-view";
import {
  activityLogFilter,
  dayOf,
  isCorrelation,
  LOG_LEVELS,
  type LogFilterValues,
  type LogSearch,
  logFilterValues,
  logSearchOf,
  startOfDay,
} from "./log-filter";
import { logChannelsQuery, logPagesQuery } from "./log-queries";
import { saveFile } from "./save-file";

/**
 * The state and actions of the technical log: its filter, which the
 * address of the page holds, its entries page by page, newest first,
 * loading older pages, loading them all anew, and the details of the
 * expanded entries, and its export as a file. A changed filter starts
 * again from the newest entry with every entry collapsed.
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
  const expansion = useExpansion(JSON.stringify(values));
  const [exportOpen, setExportOpen] = useState(false);
  const exporter = useMutation({
    mutationFn: () => facade.export(activityLogFilter(values)),
    onSuccess: (file) => {
      saveFile(file.blob, file.fileName);
      setExportOpen(false);
    },
  });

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
  const loadedPages = pages.data?.pages ?? [];
  const rows = loadedPages.flatMap((page) =>
    page.entries.map((entry) => row(entry, page.namesUnavailable)),
  );
  const filter: LogFilterBar = {
    minLevel: values.minLevel,
    channel: values.channel,
    channels: channelChoices(channels.data ?? [], values.channel),
    from: values.from,
    to: values.to,
    correlation: correlation.text,
    correlationError: correlation.valid ? "none" : "malformed",
  };
  const exportState: LogExportState = {
    menu: exportOpen
      ? {
          kind: "open",
          download: exporter.isPending ? "pending" : "enabled",
          failed: exporter.isError,
        }
      : { kind: "closed" },
    summary: {
      minLevel: values.minLevel,
      channel:
        values.channel === ""
          ? { kind: "all" }
          : { kind: "one", name: values.channel },
      range: range(values),
    },
    result:
      exporter.data === undefined || exportOpen
        ? { kind: "none" }
        : exporter.data.cutOffAt === null
          ? { kind: "complete", entries: exporter.data.entries }
          : { kind: "cutOff", until: exporter.data.cutOffAt },
  };
  const state: LogState = {
    filter,
    export: exportState,
    list: pages.isPending
      ? { kind: "loading" }
      : pages.isError && !pages.isFetchNextPageError
        ? { kind: "failed", retry: pages.isRefetching ? "pending" : "enabled" }
        : rows.length === 0
          ? { kind: "empty" }
          : {
              kind: "loaded",
              rows,
              more,
              expanded: expansion.ids,
              notice: loadedPages.some((page) => page.namesUnavailable)
                ? "namesUnavailable"
                : "none",
            },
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
    onExpandedChange: expansion.set,
    onExportOpen: () => {
      exporter.reset();
      setExportOpen(true);
    },
    onExportClose: () => {
      if (!exporter.isPending) {
        setExportOpen(false);
      }
    },
    onExportDownload: () => {
      if (!exporter.isPending) {
        exporter.mutate();
      }
    },
    onExportNarrow: () => {
      // The day of the oldest exported entry becomes the last day, so
      // the next export reaches the older entries.
      const until = exporter.data?.cutOffAt;
      if (until !== null && until !== undefined) {
        exporter.reset();
        change({ to: dayOf(until) });
      }
    },
    onShowRequest: (id: string) => {
      // Every entry of the request: all levels, every day it may lie on,
      // every channel.
      onSearchChange({ correlation: id, minLevel: "debug", from: "" });
    },
  };
}

/**
 * The days of a filter as the export menu names them.
 */
function range(values: LogFilterValues): LogExportState["summary"]["range"] {
  const from = startOfDay(values.from, 0);
  const to = startOfDay(values.to, 0);
  if (from === null) {
    return to === null ? { kind: "all" } : { kind: "until", to };
  }
  return to === null ? { kind: "since", from } : { kind: "between", from, to };
}

/**
 * The IDs of the expanded rows for the filter with the given key. Rows
 * of another filter are collapsed, so a changed filter collapses all.
 */
function useExpansion(filterKey: string) {
  const [expansion, setExpansion] = useState<{
    readonly filterKey: string;
    readonly ids: readonly string[];
  }>({ filterKey, ids: [] });
  return {
    ids: expansion.filterKey === filterKey ? expansion.ids : [],
    set: (ids: readonly string[]) => setExpansion({ filterKey, ids }),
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

function row(entry: ActivityLogEntry, namesUnavailable: boolean): LogRow {
  const who =
    entry.actor === null ? null : userActor(entry.actor, namesUnavailable);
  return {
    id: String(entry.id),
    time: entry.time,
    level: entry.level,
    channel: entry.channel,
    message: entry.message,
    actor: who ?? { kind: "system" },
    detail: detail(entry, who),
  };
}

/**
 * The details of an entry in their order. The actor is left out for the
 * system, event and parameters for an entry that is not an activity.
 */
function detail(
  entry: ActivityLogEntry,
  who: LogUserActor | null,
): readonly LogDetailItem[] {
  return [
    { kind: "correlation", id: entry.correlation },
    ...(who === null ? [] : [{ kind: "actor", actor: who } as const]),
    ...(entry.event === null
      ? []
      : [{ kind: "event", event: entry.event } as const]),
    ...(entry.event === null || entry.params === null
      ? []
      : [{ kind: "params", params: entry.params } as const]),
    { kind: "expiresAt", time: entry.expiresAt },
    { kind: "context", context: entry.context },
  ];
}

/**
 * The user who caused an entry. Without a name the user was deleted,
 * unless the names of the page could not be read.
 */
function userActor(
  who: NonNullable<ActivityLogEntry["actor"]>,
  namesUnavailable: boolean,
): LogUserActor {
  const shortId = shortIdOf(who.id);
  if (who.name !== null) {
    return { kind: "user", name: who.name, shortId };
  }
  return namesUnavailable
    ? { kind: "unnamed", shortId }
    : { kind: "deleted", shortId };
}

/** An ID shortened to its first and last four characters, such as b41e…9a07. */
function shortIdOf(id: string): string {
  return id.length <= 9 ? id : `${id.slice(0, 4)}…${id.slice(-4)}`;
}
