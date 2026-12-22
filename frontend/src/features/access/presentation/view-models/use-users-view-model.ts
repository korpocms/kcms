import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type {
  AccessAccount,
  AccessFacade,
  AccountChangeResult,
  PasswordLinkIssueResult,
} from "../../domain/public-api/access-facade";
import type {
  LinkDeliveryChoice,
  PasswordLinkDialog,
  UserChange,
  UserEntry,
  UserFilter,
  UsersState,
} from "../views/users-view";

const USERS_QUERY_KEY = ["access", "users"] as const;

/**
 * Whether the installation can send e-mail. Mail delivery of password
 * links follows with core Mail; until then links are only shown.
 */
const MAIL: "available" | "unavailable" = "unavailable";

/**
 * The state and actions of the user administration: the accounts,
 * changing the chosen one's administration and block, each after
 * confirmation, and issuing a password link for it. issuesLinks says
 * whether the user may issue password links, administers whether they
 * are an administrator, which links for administrators need.
 */
export function useUsersViewModel(
  facade: AccessFacade,
  rights: { readonly issuesLinks: boolean; readonly administers: boolean },
) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<UsersState["notice"]>("none");
  const [confirm, setConfirm] = useState<UsersState["confirm"]>("none");
  const [toast, setToast] = useState<UsersState["toast"]>({ kind: "none" });
  const [saves, setSaves] = useState(0);
  const [filter, setFilter] = useState<UserFilter>(DEFAULT_FILTER);
  const [linkDialog, setLinkDialog] = useState<PasswordLinkDialog>({
    kind: "closed",
  });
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
  const issue = useMutation({
    mutationFn: (input: {
      user: AccessAccount;
      delivery: LinkDeliveryChoice;
    }): Promise<PasswordLinkIssueResult> =>
      facade.issuePasswordLink(input.user.id, input.delivery),
    onMutate: (input) =>
      setLinkDialog(choosing(input.delivery, "pending", "none")),
    onSuccess: (result, input) => {
      setLinkDialog(dialogAfter(result, input.delivery));
    },
    onError: (_error, input) =>
      setLinkDialog(choosing(input.delivery, "enabled", "failed")),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY }),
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
    linkIssue:
      selected !== undefined &&
      rights.issuesLinks &&
      (!selected.administrator || rights.administers)
        ? "allowed"
        : "not-allowed",
    linkDialog,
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
      setLinkDialog({ kind: "closed" });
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
    onLinkOpen: () =>
      setLinkDialog(choosing(defaultDelivery(MAIL), "enabled", "none")),
    onLinkDeliveryChange: (value: string) => {
      if (linkDialog.kind === "choosing" && !issue.isPending) {
        setLinkDialog({
          ...linkDialog,
          delivery: value === "mail" ? "mail" : "show",
          notice: "none",
        });
      }
    },
    onLinkIssue: () => {
      if (
        selected !== undefined &&
        linkDialog.kind === "choosing" &&
        !issue.isPending
      ) {
        issue.mutate({ user: selected, delivery: linkDialog.delivery });
      }
    },
    onLinkClose: () => {
      if (!issue.isPending) {
        setLinkDialog({ kind: "closed" });
      }
    },
  };
}

const DEFAULT_FILTER: UserFilter = { standing: "all" };

/** Mail is the default, unless the installation cannot send e-mail. */
function defaultDelivery(
  mail: "available" | "unavailable",
): LinkDeliveryChoice {
  return mail === "available" ? "mail" : "show";
}

function choosing(
  delivery: LinkDeliveryChoice,
  busy: "enabled" | "pending",
  notice: Extract<PasswordLinkDialog, { kind: "choosing" }>["notice"],
): PasswordLinkDialog {
  return { kind: "choosing", delivery, mail: MAIL, busy, notice };
}

function dialogAfter(
  result: PasswordLinkIssueResult,
  delivery: LinkDeliveryChoice,
): PasswordLinkDialog {
  switch (result.kind) {
    case "shown":
      return { kind: "shown", url: result.url, expiresAt: result.expiresAt };
    case "mailed":
      return { kind: "closed" };
    case "mail-unavailable":
      return choosing("show", "enabled", "mail-unavailable");
    case "unknown-account":
      return choosing(delivery, "enabled", "unknown-account");
  }
}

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
    canAdminister: user.canAdminister,
    blocked: user.blocked,
    hasPassword: user.hasPassword,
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
