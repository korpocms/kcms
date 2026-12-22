import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
import {
  type FileSettingsSaveOutcome,
  type FilesFacade,
  retentionMonthsOf,
} from "../../domain/public-api/files-facade";
import type {
  FilesSettingsForm,
  FilesSettingsState,
} from "../views/files-settings-view";
import { FILES_QUERY_KEY } from "./use-files-view-model";

const SETTINGS_KEY = [...FILES_QUERY_KEY, "settings"] as const;

/**
 * The state and actions of the Dateiablage section of the configuration:
 * the retention of the activity log as typed, until it is saved or the
 * page is left, the storage per Ablage, and the activity log, a page at
 * a time.
 */
export function useFilesSettingsViewModel(facade: FilesFacade) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<string | null>(null);
  // Set when the months typed are out of range, or the API rejected them.
  const [invalid, setInvalid] = useState(false);
  const [notice, setNotice] = useState<FilesSettingsForm["notice"]>("none");
  const [toast, setToast] = useState<FilesSettingsState["toast"]>({
    kind: "none",
  });
  const settings = useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: () => facade.settings(),
  });
  const usage = useQuery({
    queryKey: [...FILES_QUERY_KEY, "usage"],
    queryFn: () => facade.usage(),
  });
  const activity = useInfiniteQuery({
    queryKey: [...FILES_QUERY_KEY, "activity"],
    queryFn: ({ pageParam }) => facade.activity(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });

  const save = useMutation({
    mutationFn: (months: number): Promise<FileSettingsSaveOutcome> =>
      facade.saveSettings({ activityRetentionMonths: months }),
    onSuccess: (outcome, months) => {
      switch (outcome) {
        case "saved":
          queryClient.setQueryData(SETTINGS_KEY, {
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
      }
    },
    onError: () => setNotice("save-failed"),
  });

  const loaded = settings.data;
  const value =
    draft ??
    (loaded === undefined ? null : String(loaded.activityRetentionMonths));

  const content = ((): FilesSettingsState["content"] => {
    if (settings.isPending) {
      return { kind: "loading" };
    }
    if (settings.isError || value === null) {
      return { kind: "failed" };
    }
    return {
      kind: "loaded",
      form: {
        retentionMonths: value,
        retentionError: invalid ? "invalid" : "none",
        notice,
        saveState: save.isPending ? "pending" : "enabled",
      },
    };
  })();

  return {
    state: {
      content,
      usage: usage.isPending
        ? { kind: "loading" }
        : usage.isError
          ? { kind: "failed" }
          : {
              kind: "loaded",
              roots: usage.data.roots,
              free:
                usage.data.freeBytes === null
                  ? { kind: "unknown" }
                  : { kind: "known", bytes: usage.data.freeBytes },
            },
      activity: activity.isPending
        ? { kind: "loading" }
        : activity.isError
          ? { kind: "failed" }
          : {
              kind: "loaded",
              entries: activity.data.pages.flatMap((page) => page.entries),
              list: activity.data.pages.some((page) => page.entries.length > 0)
                ? "loaded"
                : "empty",
              more: activity.isFetchingNextPage
                ? "loading"
                : activity.hasNextPage
                  ? "available"
                  : "none",
            },
      toast,
    } satisfies FilesSettingsState,
    onRetentionMonthsChange: (months: string) => {
      setDraft(months);
      setInvalid(false);
      setNotice("none");
    },
    onSave: () => {
      if (value === null || save.isPending) {
        return;
      }
      const months = retentionMonthsOf(value);
      if (months === null) {
        setInvalid(true);
        return;
      }
      save.mutate(months);
    },
    onLoadMore: () => {
      if (activity.hasNextPage && !activity.isFetchingNextPage) {
        void activity.fetchNextPage();
      }
    },
  };
}
