import { useState } from "react";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange as useCoreChange,
} from "../../../../core/query/public-api/use-change";
import type {
  EventsChangeOutcome,
  EventsChangeRefusal,
  EventsSaveOutcome,
} from "../../domain/public-api/events-facade";
import { EVENTS_KEY } from "./event-queries";

type Outcome = EventsChangeOutcome | EventsSaveOutcome;

/**
 * Why the last change was not done.
 */
export type ChangeNotice = EventsChangeRefusal | "none" | "failed";

/**
 * The toast of the last change that was done; a new key shows it again.
 */
export type ChangeToast<Change> =
  | { readonly kind: "none" }
  | { readonly kind: "shown"; readonly key: number; readonly change: Change };

/**
 * Runs one change at a time, reloads the feature's data afterwards,
 * and reports how it ended: a failure as notice, a done change with toast
 * as a new toast. onDone runs only after a change that was done, with
 * the ID of what it saved, onEnd after every change.
 */
export function useChange<Change>(): {
  readonly notice: ChangeNotice;
  readonly toast: ChangeToast<Change>;
  readonly busy: "enabled" | "pending";
  readonly clearNotice: () => void;
  readonly run: (
    change: () => Promise<Outcome>,
    options?: {
      readonly toast?: Change;
      readonly onDone?: (savedId: string | undefined) => void;
      readonly onEnd?: () => void;
    },
  ) => void;
} {
  const cache = useReadCache();
  const [notice, setNotice] = useState<ChangeNotice>("none");
  const [toast, setToast] = useState<ChangeToast<Change>>({ kind: "none" });
  const core = useCoreChange({
    run: (change: () => Promise<Outcome>) => change(),
    onSettled: () => cache.invalidate(EVENTS_KEY),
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
          options.onDone?.("id" in outcome ? outcome.id : undefined);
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
    case "title-missing":
    case "ends-before-start":
    case "in-use":
    case "refused":
      return outcome.kind;
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}
