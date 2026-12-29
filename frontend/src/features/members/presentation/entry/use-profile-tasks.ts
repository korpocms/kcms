import { useState } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  MemberProfileTask,
  MembersChangeOutcome,
} from "../../domain/public-api/members-facade";
import { MEMBERS_QUERY_KEY, tasksRead } from "../view-models/member-queries";
import { useMembersFacade } from "./members-facade-context";

export type { MemberProfileTask };

/** A task of the own profile that is done by confirming it. */
export type ConfirmTask = Extract<
  MemberProfileTask,
  { kind: "confirm-address" | "confirm-email" }
>;

/**
 * The open tasks of the caller's own profile (PRD 005), such as for the
 * start page: empty while loading, after a failure, or for callers the
 * server gives none. confirm confirms an address or the e-mail address
 * as of today; once done, the task is gone. hasFailed says that the last
 * confirmation was refused or failed.
 */
export function useProfileTasks(): {
  readonly tasks: readonly MemberProfileTask[];
  readonly confirm: (task: ConfirmTask) => void;
  readonly hasFailed: boolean;
} {
  const facade = useMembersFacade();
  const cache = useReadCache();
  const [hasFailed, setFailed] = useState(false);
  const tasks = latestData(useRead(tasksRead(facade)));
  const memberId = tasks?.memberId ?? null;
  const confirmation = useChange({
    run: async (task: ConfirmTask): Promise<MembersChangeOutcome> => {
      if (memberId === null) {
        return { kind: "refused" };
      }
      switch (task.kind) {
        case "confirm-address":
          return facade.confirmAddress(memberId, task.addressIndex);
        case "confirm-email":
          return facade.confirmEmail(memberId);
      }
    },
    // The confirmation date shows on the profile too.
    onOutcome: (outcome) => {
      if (outcome.kind === "done") {
        void cache.invalidate(MEMBERS_QUERY_KEY);
      }
    },
  });
  return {
    tasks: tasks?.tasks ?? [],
    confirm: (task) => {
      setFailed(false);
      confirmation.start(task, (outcome) => setFailed(outcome.kind !== "done"));
    },
    hasFailed,
  };
}
