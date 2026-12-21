import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { SemestersChangeOutcome } from "../../domain/public-api/semesters-facade";
import type { BusyState, ChangeNotice } from "../views/semesters-view";
import { SEMESTERS_QUERY_KEY } from "./semester-queries";

/**
 * Runs one change at a time, reloads the feature's queries afterwards,
 * and reports how it ended. onDone runs only after a change that was done.
 */
export function useChange(): {
  readonly notice: ChangeNotice;
  readonly busy: BusyState;
  readonly clearNotice: () => void;
  readonly run: (
    change: () => Promise<SemestersChangeOutcome>,
    onDone?: () => void,
  ) => void;
} {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<ChangeNotice>("none");
  const mutation = useMutation({
    mutationFn: (change: () => Promise<SemestersChangeOutcome>) => change(),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: SEMESTERS_QUERY_KEY }),
  });
  return {
    notice,
    busy: mutation.isPending ? "pending" : "enabled",
    clearNotice: () => setNotice("none"),
    run: (change, onDone) => {
      if (mutation.isPending) {
        return;
      }
      mutation.mutate(change, {
        onSuccess: (outcome) => {
          setNotice(outcome === "done" ? "saved" : outcome);
          if (outcome === "done") {
            onDone?.();
          }
        },
        onError: () => setNotice("failed"),
      });
    },
  };
}
