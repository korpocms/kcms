import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { MembersChangeOutcome } from "../../domain/public-api/members-facade";
import type { BusyState, ChangeNotice } from "../views/members-view";
import { MEMBERS_QUERY_KEY } from "./member-queries";

/**
 * Runs one change at a time, reloads the feature's queries afterwards,
 * and reports how it ended. onDone runs only after a change that was done.
 */
export function useChange(): {
  readonly notice: ChangeNotice;
  readonly busy: BusyState;
  readonly clearNotice: () => void;
  readonly run: (
    change: () => Promise<MembersChangeOutcome>,
    onDone?: () => void,
  ) => void;
} {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<ChangeNotice>("none");
  const mutation = useMutation({
    mutationFn: (change: () => Promise<MembersChangeOutcome>) => change(),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: MEMBERS_QUERY_KEY }),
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
          setNotice(outcome === "done" ? "saved" : "refused");
          if (outcome === "done") {
            onDone?.();
          }
        },
        onError: () => setNotice("failed"),
      });
    },
  };
}
