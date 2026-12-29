import { useState } from "react";
import {
  definePagedRead,
  defineRead,
  latestData,
  type PagedReadState,
  type ReadState,
} from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import {
  usePagedRead,
  useRead,
} from "../../../../core/query/public-api/use-read";
import {
  type FileActivityPage,
  type FilesFacade,
  type FileUsage,
  retentionMonthsOf,
} from "../../domain/public-api/files-facade";
import type {
  FilesSettingsForm,
  FilesSettingsState,
} from "../views/files-settings-view";
import { FILES_QUERY_KEY } from "./use-files-view-model";

const settingsRead = (facade: FilesFacade) =>
  defineRead({
    key: [...FILES_QUERY_KEY, "settings"],
    run: (signal) => facade.settings(signal),
  });

const usageRead = (facade: FilesFacade) =>
  defineRead({
    key: [...FILES_QUERY_KEY, "usage"],
    run: (signal) => facade.usage(signal),
  });

const activityRead = (facade: FilesFacade) =>
  definePagedRead({
    key: [...FILES_QUERY_KEY, "activity"],
    run: (cursor, signal) => facade.activity(cursor, signal),
    first: null as string | null,
    next: (last) => last.nextCursor,
  });

/**
 * The state and actions of the Dateiablage section of the configuration:
 * the retention of the activity log as typed, until it is saved or the
 * page is left, the storage per Ablage, and the activity log, a page at
 * a time.
 */
export function useFilesSettingsViewModel(facade: FilesFacade) {
  const cache = useReadCache();
  const [draft, setDraft] = useState<string | null>(null);
  // Set when the months typed are out of range, or the API rejected them.
  const [invalid, setInvalid] = useState(false);
  const [notice, setNotice] = useState<FilesSettingsForm["notice"]>("none");
  const [toast, setToast] = useState<FilesSettingsState["toast"]>({
    kind: "none",
  });
  const settings = useRead(settingsRead(facade));
  const usage = useRead(usageRead(facade));
  const activity = usePagedRead(activityRead(facade));

  const save = useChange({
    run: (months: number) =>
      facade.saveSettings({ activityRetentionMonths: months }),
    onOutcome: (outcome, months) => {
      switch (outcome.kind) {
        case "saved":
          cache.set(settingsRead(facade), {
            activityRetentionMonths: months,
          });
          setDraft(null);
          setInvalid(false);
          setToast((last) => ({
            kind: "saved",
            key: last.kind === "saved" ? last.key + 1 : 1,
          }));
          return;
        case "rejected":
          setInvalid(true);
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setNotice("save-failed");
          return;
        default:
          outcome satisfies never;
      }
    },
  });

  const loaded = latestData(settings);
  const value =
    draft ??
    (loaded === undefined ? null : String(loaded.activityRetentionMonths));

  const content = ((): FilesSettingsState["content"] => {
    switch (settings.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        return { kind: "failed" };
      case "loaded":
        return {
          kind: "loaded",
          form: {
            retentionMonths:
              draft ?? String(settings.data.activityRetentionMonths),
            retentionError: invalid ? "invalid" : "none",
            notice,
            saveState: save.isRunning ? "pending" : "enabled",
          },
        };
    }
  })();

  return {
    state: {
      content,
      usage: usageState(usage),
      activity: activityState(activity.state),
      toast,
    } satisfies FilesSettingsState,
    onRetentionMonthsChange: (months: string) => {
      setDraft(months);
      setInvalid(false);
      setNotice("none");
    },
    onSave: () => {
      if (value === null || save.isRunning) {
        return;
      }
      const months = retentionMonthsOf(value);
      if (months === null) {
        setInvalid(true);
        return;
      }
      save.start(months);
    },
    onLoadMore: activity.loadMore,
  };
}

function usageState(usage: ReadState<FileUsage>): FilesSettingsState["usage"] {
  switch (usage.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return {
        kind: "loaded",
        roots: usage.data.roots,
        free:
          usage.data.freeBytes === null
            ? { kind: "unknown" }
            : { kind: "known", bytes: usage.data.freeBytes },
      };
  }
}

/** The activity log; failed as well when only its next page failed. */
function activityState(
  activity: PagedReadState<FileActivityPage>,
): FilesSettingsState["activity"] {
  switch (activity.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return activity.more === "failed"
        ? { kind: "failed" }
        : {
            kind: "loaded",
            entries: activity.data.flatMap((page) => page.entries),
            list: activity.data.some((page) => page.entries.length > 0)
              ? "loaded"
              : "empty",
            more: activity.more,
          };
  }
}
