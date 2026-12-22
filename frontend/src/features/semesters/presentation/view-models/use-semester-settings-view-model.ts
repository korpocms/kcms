import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  handoverDaysOf,
  type SemestersFacade,
  type SettingsSaveOutcome,
} from "../../domain/public-api/semesters-facade";
import type {
  SemesterSettingsForm,
  SemesterSettingsState,
} from "../views/semester-settings-view";

const QUERY_KEY = ["semesters", "settings"] as const;

/**
 * The state and actions of the semester settings: the handover period as
 * typed, until it is saved or the page is left, and saving with the check
 * of the backend done first.
 */
export function useSemesterSettingsViewModel(facade: SemestersFacade) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [notice, setNotice] = useState<SemesterSettingsForm["notice"]>("none");
  const [toast, setToast] = useState<SemesterSettingsState["toast"]>({
    kind: "none",
  });
  const settings = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => facade.settings(),
  });

  const save = useMutation({
    mutationFn: (handoverDays: number): Promise<SettingsSaveOutcome> =>
      facade.saveSettings({ handoverDays }),
    onSuccess: (outcome, handoverDays) => {
      switch (outcome) {
        case "saved":
          queryClient.setQueryData(QUERY_KEY, { handoverDays });
          setDraft(null);
          setChecked(false);
          setNotice("none");
          setToast((last) => ({
            kind: "saved",
            key: last.kind === "saved" ? last.key + 1 : 1,
          }));
          return;
        case "rejected":
          setChecked(true);
          setNotice("rejected");
      }
    },
    onError: () => setNotice("save-failed"),
  });

  const loaded = settings.data;
  const value =
    draft ?? (loaded === undefined ? null : String(loaded.handoverDays));

  const content = ((): SemesterSettingsState["content"] => {
    if (settings.isPending) {
      return { kind: "loading" };
    }
    if (settings.isError || value === null) {
      return { kind: "failed" };
    }
    return {
      kind: "loaded",
      form: {
        handoverDays: value,
        handoverError:
          (checked && handoverDaysOf(value) === null) || notice === "rejected"
            ? "invalid"
            : "none",
        notice,
        saveState: save.isPending ? "pending" : "enabled",
      },
    };
  })();

  return {
    state: { content, toast } satisfies SemesterSettingsState,
    onHandoverDaysChange: (days: string) => {
      setDraft(days);
      setNotice("none");
    },
    onSave: () => {
      if (value === null || save.isPending) {
        return;
      }
      setChecked(true);
      const days = handoverDaysOf(value);
      if (days === null) {
        setNotice("rejected");
        return;
      }
      save.mutate(days);
    },
  };
}
