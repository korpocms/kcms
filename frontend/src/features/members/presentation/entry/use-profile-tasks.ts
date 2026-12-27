import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MemberProfileTask } from "../../domain/public-api/members-facade";
import { MEMBERS_QUERY_KEY } from "../view-models/member-queries";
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
  const queryClient = useQueryClient();
  const tasks = useQuery({
    queryKey: [...MEMBERS_QUERY_KEY, "tasks"],
    queryFn: () => facade.tasks(),
    retry: false,
  }).data;
  const memberId = tasks?.memberId ?? null;
  const confirmation = useMutation({
    mutationFn: async (task: ConfirmTask) => {
      if (memberId === null) {
        return "refused";
      }
      switch (task.kind) {
        case "confirm-address":
          return facade.confirmAddress(memberId, task.addressIndex);
        case "confirm-email":
          return facade.confirmEmail(memberId);
      }
    },
    // The confirmation date shows on the profile too.
    onSuccess: (outcome) => {
      if (outcome === "done") {
        void queryClient.invalidateQueries({ queryKey: MEMBERS_QUERY_KEY });
      }
    },
  });
  return {
    tasks: tasks?.tasks ?? [],
    confirm: (task) => confirmation.mutate(task),
    hasFailed:
      confirmation.isError ||
      (confirmation.data !== undefined && confirmation.data !== "done"),
  };
}
