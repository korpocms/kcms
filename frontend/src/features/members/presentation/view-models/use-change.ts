import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { MembersChangeOutcome } from "../../domain/public-api/members-facade";
import type {
  BusyState,
  ChangeNotice,
  ChangeToast,
} from "../views/members-view";
import { MEMBERS_QUERY_KEY } from "./member-queries";

/**
 * What happens after a change: onDone only after a change that was done,
 * onEnd after any outcome, and toast names the success message.
 */
type After = {
  readonly onDone?: () => void;
  readonly onEnd?: () => void;
  readonly toast?: "saved" | "deleted";
};

/**
 * Runs one change at a time, reloads the feature's queries afterwards,
 * and reports how it ended: success as a toast, refusal or failure as a
 * notice.
 */
export function useChange(): {
  readonly notice: ChangeNotice;
  readonly toast: ChangeToast;
  readonly busy: BusyState;
  readonly clearNotice: () => void;
  readonly run: (
    change: () => Promise<MembersChangeOutcome>,
    after?: After,
  ) => void;
} {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<ChangeNotice>("none");
  const [toast, setToast] = useState<ChangeToast>({ kind: "none" });
  const mutation = useMutation({
    mutationFn: (change: () => Promise<MembersChangeOutcome>) => change(),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: MEMBERS_QUERY_KEY }),
  });
  return {
    notice,
    toast,
    busy: mutation.isPending ? "pending" : "enabled",
    clearNotice: () => setNotice("none"),
    run: (change, after = {}) => {
      if (mutation.isPending) {
        return;
      }
      mutation.mutate(change, {
        onSuccess: (outcome) => {
          if (outcome === "done") {
            setNotice("none");
            // A new key shows the toast again for the next success.
            setToast((current) => ({
              kind: after.toast ?? "saved",
              key: current.kind === "none" ? 1 : current.key + 1,
            }));
            after.onDone?.();
          } else {
            setNotice("refused");
          }
          after.onEnd?.();
        },
        onError: () => {
          setNotice("failed");
          after.onEnd?.();
        },
      });
    },
  };
}
