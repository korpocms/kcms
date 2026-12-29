import { useState } from "react";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange as useCoreChange,
} from "../../../../core/query/public-api/use-change";
import type {
  SemestersChangeOutcome,
  SemestersSaveOutcome,
} from "../../domain/public-api/semesters-facade";
import type {
  BusyState,
  ChangeNotice,
  DoneChange,
  DoneToast,
} from "../views/semesters-view";
import { SEMESTERS_KEY } from "./semester-queries";

/** How a change ended; failed when a further step after saving did. */
type Outcome =
  | SemestersChangeOutcome
  | SemestersSaveOutcome
  | { readonly kind: "failed" };

/**
 * Runs one change at a time, reloads the feature's data afterwards,
 * and reports how it ended: a failure as notice, a done change with toast
 * as a new toast. onDone runs only after a change that was done, onEnd
 * after every change.
 */
export function useChange(): {
  readonly notice: ChangeNotice;
  readonly toast: DoneToast;
  readonly busy: BusyState;
  readonly clearNotice: () => void;
  readonly run: (
    change: () => Promise<Outcome>,
    options?: {
      readonly toast?: DoneChange;
      readonly onDone?: () => void;
      readonly onEnd?: () => void;
    },
  ) => void;
} {
  const cache = useReadCache();
  const [notice, setNotice] = useState<ChangeNotice>("none");
  const [toast, setToast] = useState<DoneToast>({ kind: "none" });
  const core = useCoreChange({
    run: (change: () => Promise<Outcome>) => change(),
    onSettled: () => cache.invalidate(SEMESTERS_KEY),
  });
  return {
    notice,
    toast,
    busy: core.isRunning ? "pending" : "enabled",
    clearNotice: () => setNotice("none"),
    run: (change, options = {}) => {
      if (core.isRunning) {
        return;
      }
      core.start(change, (outcome) => {
        setNotice(noticeOf(outcome));
        if (outcome.kind === "done") {
          const done = options.toast;
          if (done !== undefined) {
            setToast((last) => ({
              kind: "shown",
              key: last.kind === "shown" ? last.key + 1 : 1,
              change: done,
            }));
          }
          options.onDone?.();
        }
        options.onEnd?.();
      });
    },
  };
}

function noticeOf(outcome: ReportedOutcome<Outcome>): ChangeNotice {
  switch (outcome.kind) {
    case "done":
      return "none";
    case "start-taken":
    case "own-charge":
    case "refused":
    case "failed":
      return outcome.kind;
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}
