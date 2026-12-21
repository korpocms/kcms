import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type {
  AccessAccount,
  AccessFacade,
  AccountChangeResult,
} from "../../domain/public-api/access-facade";
import type { UserEntry, UsersState } from "../views/users-view";

const USERS_QUERY_KEY = ["access", "users"] as const;

/**
 * The state and actions of the user administration: the accounts and
 * switching the chosen one's administration and block.
 */
export function useUsersViewModel(facade: AccessFacade) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<UsersState["notice"]>("none");
  const users = useQuery({
    queryKey: USERS_QUERY_KEY,
    queryFn: () => facade.users(),
  });
  const change = useMutation({
    mutationFn: (run: () => Promise<AccountChangeResult>) => run(),
    onSuccess: (result) => setNotice(result === "done" ? "saved" : result),
    onError: () => setNotice("failed"),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY }),
  });
  const selected = users.data?.find((user) => user.id === selectedId);

  const state: UsersState = {
    list: users.isPending
      ? { kind: "loading" }
      : users.isError
        ? { kind: "failed" }
        : { kind: "loaded", users: users.data.map(entry) },
    selected:
      selected === undefined
        ? { kind: "none" }
        : { kind: "user", user: entry(selected) },
    notice,
    busy: change.isPending ? "pending" : "enabled",
  };

  const run = (
    action: (user: AccessAccount) => Promise<AccountChangeResult>,
  ) => {
    if (selected !== undefined && !change.isPending) {
      change.mutate(() => action(selected));
    }
  };

  return {
    state,
    onSelect: (id: string) => {
      setSelectedId(id);
      setNotice("none");
    },
    onToggleAdministrator: () =>
      run((user) => facade.setAdministrator(user.id, !user.administrator)),
    onToggleBlocked: () =>
      run((user) => facade.setBlocked(user.id, !user.blocked)),
  };
}

function entry(user: AccessAccount): UserEntry {
  return {
    id: user.id,
    displayName: user.displayName,
    email: user.email,
    administrator: user.administrator,
    blocked: user.blocked,
    groups: user.groups.map((group) => ({
      name: group.displayName,
      kind: group.kind,
    })),
    permissions: user.permissions,
    standing: user.blocked
      ? "blocked"
      : user.administrator
        ? "administrator"
        : user.hasPassword
          ? "active"
          : "no-password",
  };
}
