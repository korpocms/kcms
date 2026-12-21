import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { SemestersChangeOutcome } from "../../domain/public-api/semesters-facade";
import type {
  BusyState,
  ChangeNotice,
  DoneChange,
  DoneToast,
} from "../views/semesters-view";
import { SEMESTERS_QUERY_KEY } from "./semester-queries";

/**
 * Runs one change at a time, reloads the feature's queries afterwards,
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
    change: () => Promise<SemestersChangeOutcome>,
    options?: {
      readonly toast?: DoneChange;
      readonly onDone?: () => void;
      readonly onEnd?: () => void;
    },
  ) => void;
} {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<ChangeNotice>("none");
  const [toast, setToast] = useState<DoneToast>({ kind: "none" });
  const mutation = useMutation({
    mutationFn: (change: () => Promise<SemestersChangeOutcome>) => change(),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: SEMESTERS_QUERY_KEY }),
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
        onSuccess: (outcome) => {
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
          options.onDone?.();
        },
        onError: () => setNotice("failed"),
        onSettled: () => options.onEnd?.(),
      });
    },
  };
}
