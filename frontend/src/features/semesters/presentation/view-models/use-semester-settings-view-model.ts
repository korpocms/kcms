import { useState } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import {
  handoverDaysOf,
  type SemestersFacade,
  type SettingsSaveOutcome,
} from "../../domain/public-api/semesters-facade";
import type {
  SemesterSettingsForm,
  SemesterSettingsState,
} from "../views/semester-settings-view";
import { settingsRead } from "./semester-queries";

/**
 * The state and actions of the semester settings: the handover period as
 * typed, until it is saved or the page is left, and saving with the check
 * of the backend done first.
 */
export function useSemesterSettingsViewModel(facade: SemestersFacade) {
  const cache = useReadCache();
  const [draft, setDraft] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [notice, setNotice] = useState<SemesterSettingsForm["notice"]>("none");
  const [toast, setToast] = useState<SemesterSettingsState["toast"]>({
    kind: "none",
  });
  const settings = useRead(settingsRead(facade));

  const save = useChange({
    run: (handoverDays: number) => facade.saveSettings({ handoverDays }),
    onOutcome: (outcome, handoverDays) => {
      setNotice(noticeOf(outcome));
      if (outcome.kind === "saved") {
        cache.set(settingsRead(facade), { handoverDays });
        setDraft(null);
        setChecked(false);
        setToast((last) => ({
          kind: "saved",
          key: last.kind === "saved" ? last.key + 1 : 1,
        }));
      } else if (outcome.kind === "rejected") {
        setChecked(true);
      }
    },
  });

  const loaded = latestData(settings);
  const value =
    draft ?? (loaded === undefined ? null : String(loaded.handoverDays));

  const content = ((): SemesterSettingsState["content"] => {
    if (settings.kind === "failed") {
      return { kind: "failed" };
    }
    if (settings.kind !== "loaded" || value === null) {
      return { kind: "loading" };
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
        saveState: save.isRunning ? "pending" : "enabled",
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
      if (value === null || save.isRunning) {
        return;
      }
      setChecked(true);
      const days = handoverDaysOf(value);
      if (days === null) {
        setNotice("rejected");
        return;
      }
      save.start(days);
    },
  };
}

function noticeOf(
  outcome: ReportedOutcome<SettingsSaveOutcome>,
): SemesterSettingsForm["notice"] {
  switch (outcome.kind) {
    case "saved":
      return "none";
    case "rejected":
      return "rejected";
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "save-failed";
  }
}
