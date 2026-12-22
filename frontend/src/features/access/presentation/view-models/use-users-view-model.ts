import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type {
  AccessAccount,
  AccessFacade,
  AccountChangeResult,
} from "../../domain/public-api/access-facade";
import type {
  UserChange,
  UserEntry,
  UserFilter,
  UsersState,
} from "../views/users-view";

const USERS_QUERY_KEY = ["access", "users"] as const;

/**
 * The state and actions of the user administration: the accounts and
 * changing the chosen one's administration and block, each after
 * confirmation.
 */
export function useUsersViewModel(facade: AccessFacade) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<UsersState["notice"]>("none");
  const [confirm, setConfirm] = useState<UsersState["confirm"]>("none");
  const [toast, setToast] = useState<UsersState["toast"]>({ kind: "none" });
  const [saves, setSaves] = useState(0);
  const [filter, setFilter] = useState<UserFilter>(DEFAULT_FILTER);
  const users = useQuery({
    queryKey: USERS_QUERY_KEY,
    queryFn: () => facade.users(),
  });
  const change = useMutation({
    mutationFn: async (input: {
      user: AccessAccount;
      change: UserChange;
    }): Promise<AccountChangeResult> => apply(facade, input),
    onSuccess: (result, input) => {
      if (result === "done") {
        const key = saves + 1;
        setSaves(key);
        setNotice("none");
        setToast({
          kind: "saved",
          key: String(key),
          change: input.change,
          name: input.user.displayName,
        });
      } else {
        setNotice(result);
      }
    },
    onError: () => setNotice("failed"),
    onSettled: () => {
      setConfirm("none");
      return queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
    },
  });
  const selected = users.data?.find((user) => user.id === selectedId);

  const state: UsersState = {
    filter,
    list: users.isPending
      ? { kind: "loading" }
      : users.isError
        ? { kind: "failed" }
        : {
            kind: "loaded",
            users: users.data
              .map(entry)
              .filter(
                (user) =>
                  filter.standing === "all" ||
                  user.standing === filter.standing,
              ),
          },
    selected:
      selected === undefined
        ? { kind: "none" }
        : { kind: "user", user: entry(selected) },
    notice,
    confirm,
    toast,
    busy: change.isPending ? "pending" : "enabled",
  };

  const run = (userChange: UserChange) => {
    if (selected !== undefined && !change.isPending) {
      change.mutate({ user: selected, change: userChange });
    }
  };

  return {
    state,
    onSelect: (id: string) => {
      setSelectedId(id);
      setNotice("none");
      setConfirm("none");
    },
    onFilterChange: setFilter,
    onRequest: (userChange: UserChange) => setConfirm(userChange),
    onConfirm: () => {
      if (confirm !== "none") {
        run(confirm);
      }
    },
    onCancel: () => {
      if (!change.isPending) {
        setConfirm("none");
      }
    },
  };
}

const DEFAULT_FILTER: UserFilter = { standing: "all" };

function apply(
  facade: AccessFacade,
  input: { user: AccessAccount; change: UserChange },
): Promise<AccountChangeResult> {
  switch (input.change) {
    case "administrator-granted":
      return facade.setAdministrator(input.user.id, true);
    case "administrator-revoked":
      return facade.setAdministrator(input.user.id, false);
    case "blocked":
      return facade.setBlocked(input.user.id, true);
    case "unblocked":
      return facade.setBlocked(input.user.id, false);
  }
}

function entry(user: AccessAccount): UserEntry {
  return {
    id: user.id,
    displayName: user.displayName,
    email: user.email,
    administrator: user.administrator,
    canChangeAdministrator: user.canChangeAdministrator,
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
