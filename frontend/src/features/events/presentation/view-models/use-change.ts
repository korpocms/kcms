import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type {
  EventsChangeOutcome,
  EventsSaveOutcome,
} from "../../domain/public-api/events-facade";
import { EVENTS_QUERY_KEY } from "./event-queries";

type Outcome = EventsChangeOutcome | EventsSaveOutcome;

/**
 * Why the last change was not done.
 */
export type ChangeNotice =
  | Exclude<EventsChangeOutcome, "done">
  | "none"
  | "failed";

/**
 * The toast of the last change that was done; a new key shows it again.
 */
export type ChangeToast<Change> =
  | { readonly kind: "none" }
  | { readonly kind: "shown"; readonly key: number; readonly change: Change };

/**
 * Runs one change at a time, reloads the feature's queries afterwards,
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
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<ChangeNotice>("none");
  const [toast, setToast] = useState<ChangeToast<Change>>({ kind: "none" });
  const mutation = useMutation({
    mutationFn: (change: () => Promise<Outcome>) => change(),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY }),
  });
  return {
    notice,
    toast,
    busy: mutation.isPending ? "pending" : "enabled",
    clearNotice: () => setNotice("none"),
    run: (change, options = {}) => {
      if (mutation.isPending) {
        return;
      }
      mutation.mutate(change, {
        onSuccess: (result) => {
          const outcome = typeof result === "string" ? result : result.outcome;
          if (outcome !== "done") {
            setNotice(outcome);
            return;
          }
          setNotice("none");
          const done = options.toast;
          if (done !== undefined) {
            setToast((last) => ({
              kind: "shown",
              key: last.kind === "shown" ? last.key + 1 : 1,
              change: done,
            }));
          }
          options.onDone?.(
            typeof result === "string" || result.outcome !== "done"
              ? undefined
              : result.id,
          );
        },
        onError: () => setNotice("failed"),
        onSettled: () => options.onEnd?.(),
      });
    },
  };
}
