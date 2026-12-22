import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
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
  LogTimeLabel,
  LogUserActor,
} from "../views/log-view";
import {
  activityLogFilter,
  correlationOf,
  followsNow,
  isDefaultTime,
  type LogFilterValues,
  type LogSearch,
  logFilterValues,
  logSearchOf,
  MAX_CORRELATION_LENGTH,
  QUICK_RANGES,
  type TimeSelection,
  type TimeWindow,
  timeWindow,
} from "./log-filter";
import { logChannelsQuery, logPagesQuery } from "./log-queries";
import { saveFile } from "./save-file";

/** How long the correlation field waits after a keystroke to filter. */
const CORRELATION_DELAY_MS = 300;

/**
 * The state and actions of the technical log: its filter, which the
 * address of the page holds, its entries page by page, newest first,
 * loading older pages, loading them all anew, and the details of the
 * expanded entries, and its export as a file. A changed filter starts
 * again from the newest entry with every entry collapsed.
 *
 * A quick range is resolved against now, which moves on when the
 * address changes and with Aktualisieren; older pages keep the times of
 * the first one. The correlation field filters once typing pauses.
 */
export function useLogViewModel(
  facade: ActivityFacade,
  search: LogSearch,
  onSearchChange: (search: LogSearch) => void,
) {
  const values = logFilterValues(search);
  const clock = useClock(JSON.stringify(search));
  const times = timeWindow(values.time, clock.now);
  const filter = activityLogFilter(values, times);
  const pages = useInfiniteQuery(logPagesQuery(facade, filter));
  const channels = useQuery(logChannelsQuery(facade));
  const correlation = useCorrelationDraft(values.correlation);
  const expansion = useExpansion(JSON.stringify(values));
  const [timeOpen, setTimeOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const exporter = useMutation({
    mutationFn: () => facade.export(filter),
    onSuccess: (file) => {
      saveFile(file.blob, file.fileName);
      setExportOpen(false);
    },
  });
  const pending = useDelay();

  // A change takes along correlation text that waits to filter, so the
  // typed text is not lost.
  const change = (changed: Partial<LogFilterValues>): void => {
    pending.cancel();
    onSearchChange(
      logSearchOf({
        ...values,
        correlation: correlationOf(correlation.text),
        ...changed,
      }),
    );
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
  const filterBar: LogFilterBar = {
    correlation: correlation.text,
    time: {
      label: timeLabel(values.time),
      quick: values.time.kind === "quick" ? values.time.range : null,
      exact: {
        from: times.from === null ? "" : times.from.toISOString(),
        to: times.to === null ? "" : times.to.toISOString(),
      },
      isChanged: !isDefaultTime(values.time),
      isOpen: timeOpen,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
    minLevel: values.minLevel,
    channel: values.channel,
    channels: channelChoices(channels.data ?? [], values.channel),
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
      range: range(times),
    },
    result:
      exporter.data === undefined || exportOpen
        ? { kind: "none" }
        : exporter.data.cutOffAt === null
          ? { kind: "complete", entries: exporter.data.entries }
          : { kind: "cutOff", until: exporter.data.cutOffAt },
  };
  const state: LogState = {
    filter: filterBar,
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

  return {
    state,
    onRefresh: () => {
      // A quick range moves on to now, which reads it anew; other times
      // stay, so their pages are read again.
      if (followsNow(values.time)) {
        clock.tick();
      } else {
        void pages.refetch();
      }
    },
    onRetry: () => {
      void pages.refetch();
    },
    onLoadMore: () => {
      if (!pages.isFetchingNextPage) {
        void pages.fetchNextPage();
      }
    },
    onCorrelationChange: (text: string) => {
      const typed = text.slice(0, MAX_CORRELATION_LENGTH);
      correlation.edit(typed);
      pending.run(() => {
        onSearchChange(
          logSearchOf({ ...values, correlation: correlationOf(typed) }),
        );
      });
    },
    onTimeOpenChange: setTimeOpen,
    onQuickRangeSelect: (id: string) => {
      const range = QUICK_RANGES.find((quick) => quick === id);
      if (range !== undefined) {
        change({ time: { kind: "quick", range } });
      }
    },
    onExactRangeApply: (from: string, to: string) => {
      change({
        time: { kind: "exact", from: momentOf(from), to: momentOf(to) },
      });
      setTimeOpen(false);
    },
    onMinLevelChange: (minLevel: LogFilterValues["minLevel"]) =>
      change({ minLevel }),
    onChannelChange: (channel: string) => change({ channel }),
    onFilterReset: () => {
      const defaults = logFilterValues({});
      change({ minLevel: defaults.minLevel, channel: defaults.channel });
    },
    onReset: () => {
      pending.cancel();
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
      // The range ends a second after the oldest exported entry, so the
      // next export reaches the older entries and also those of that
      // second the limit left out.
      const until = exporter.data?.cutOffAt;
      if (until !== null && until !== undefined) {
        exporter.reset();
        change({
          time: {
            kind: "exact",
            from: times.from,
            to: new Date(until.getTime() + SECOND_MS),
          },
        });
      }
    },
    onShowRequest: (id: string) => {
      // Every entry of the request: all levels, every stored time, every
      // channel.
      pending.cancel();
      onSearchChange({ correlation: id, minLevel: "debug", range: "all" });
    },
  };
}

const SECOND_MS = 1000;

/**
 * The moment quick ranges are resolved against: when the page opened,
 * and again whenever the filter of the address, searchKey, changes or
 * tick is called.
 */
function useClock(searchKey: string) {
  const [clock, setClock] = useState(() => ({ searchKey, now: new Date() }));
  // Adjusts the state while rendering when the address changed, as React
  // recommends instead of an effect.
  const current =
    clock.searchKey === searchKey ? clock : { searchKey, now: new Date() };
  if (current !== clock) {
    setClock(current);
  }
  return {
    now: current.now,
    tick: () => setClock({ searchKey, now: new Date() }),
  };
}

/**
 * Runs an action once a delay has passed without another run; a run or
 * cancel drops the action that still waits, and so does leaving the
 * page.
 */
function useDelay() {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
      }
    },
    [],
  );
  const cancel = (): void => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };
  return {
    cancel,
    run: (action: () => void): void => {
      cancel();
      timer.current = setTimeout(() => {
        timer.current = null;
        action();
      }, CORRELATION_DELAY_MS);
    },
  };
}

/** A UTC moment of the exact range, or null for an empty one. */
function momentOf(text: string): Date | null {
  return text === "" ? null : new Date(text);
}

/**
 * What the time button names. An exact range without start and end
 * shows every entry, as the quick range all does.
 */
function timeLabel(time: TimeSelection): LogTimeLabel {
  if (time.kind === "quick") {
    return { kind: "quick", range: time.range };
  }
  const { from, to } = time;
  if (from === null) {
    return to === null
      ? { kind: "quick", range: "all" }
      : { kind: "until", to };
  }
  return to === null ? { kind: "since", from } : { kind: "between", from, to };
}

/**
 * The times of a filter as the export menu names them.
 */
function range(times: TimeWindow): LogExportState["summary"]["range"] {
  const { from, to } = times;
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
 * after going back, and keeps the text the user is typing, which reaches
 * the address only once typing pauses, and then trimmed.
 */
function useCorrelationDraft(committed: string) {
  const [draft, setDraft] = useState({ text: committed, committed });
  // Adjusts the state while rendering when the address changed, as React
  // recommends instead of an effect. Text that the address now holds,
  // trimmed, stays as typed.
  const current =
    draft.committed === committed
      ? draft
      : {
          text:
            correlationOf(draft.text) === committed ? draft.text : committed,
          committed,
        };
  if (current !== draft) {
    setDraft(current);
  }
  return {
    text: current.text,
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
