import { useState } from "react";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange as useCoreChange,
} from "../../../../core/query/public-api/use-change";
import type { MembersChangeOutcome } from "../../domain/public-api/members-facade";
import type {
  BusyState,
  ChangeNotice,
  ChangeToast,
} from "../views/members-view";
import { MEMBERS_QUERY_KEY } from "./member-queries";

/**
 * How a change ended. failed is that of a step the app adds to it, such
 * as copying permissions.
 */
export type MembersOutcome = MembersChangeOutcome | { readonly kind: "failed" };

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
  readonly run: (change: () => Promise<MembersOutcome>, after?: After) => void;
} {
  const cache = useReadCache();
  const [notice, setNotice] = useState<ChangeNotice>("none");
  const [toast, setToast] = useState<ChangeToast>({ kind: "none" });
  const running = useCoreChange({
    run: (change: () => Promise<MembersOutcome>) => change(),
    onSettled: () => cache.invalidate(MEMBERS_QUERY_KEY),
  });
  return {
    notice,
    toast,
    busy: running.isRunning ? "pending" : "enabled",
    clearNotice: () => setNotice("none"),
    run: (change, after = {}) => {
      if (running.isRunning) {
        return;
      }
      running.start(change, (outcome) => {
        setNotice(noticeOf(outcome));
        if (outcome.kind === "done") {
          // A new key shows the toast again for the next success.
          setToast((current) => ({
            kind: after.toast ?? "saved",
            key: current.kind === "none" ? 1 : current.key + 1,
          }));
          after.onDone?.();
        }
        after.onEnd?.();
      });
    },
  };
}

function noticeOf(outcome: ReportedOutcome<MembersOutcome>): ChangeNotice {
  switch (outcome.kind) {
    case "done":
      return "none";
    case "refused":
    case "account-needs-member":
      return outcome.kind;
    case "failed":
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}
