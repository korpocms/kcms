import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type {
  AccessAccount,
  AccessAccountDirectory,
  AccessFacade,
  AccountChangeResult,
  InvitationResult,
  PasswordLinkIssueResult,
} from "../../domain/public-api/access-facade";
import type {
  InvitationDialog,
  LinkDeliveryChoice,
  LinkMailState,
  PasswordLinkDialog,
  UserChange,
  UserEntry,
  UsersState,
} from "../views/users-view";
import { usePageFilters } from "../../../../core/search-query/public-api/page-filters";
import { USER_STANDINGS } from "../views/users-view";

const USERS_QUERY_KEY = ["access", "users"] as const;

/**
 * The state and actions of the user administration: the accounts,
 * changing the chosen one's administration and block, each after
 * confirmation, issuing a password link for it, and sending an account
 * without a password a new invitation. issuesLinks says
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
  const filters = usePageFilters([
    { kind: "multi", id: "standing", options: USER_STANDINGS },
  ]);
  const [linkDialog, setLinkDialog] = useState<PasswordLinkDialog>({
    kind: "closed",
  });
  const [invitationDialog, setInvitationDialog] = useState<InvitationDialog>({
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
      mail: LinkMailState;
    }): Promise<PasswordLinkIssueResult> =>
      facade.issuePasswordLink(input.user.id, input.delivery),
    onMutate: (input) =>
      setLinkDialog(choosing(input.delivery, input.mail, "pending", "none")),
    onSuccess: (result, input) => {
      setLinkDialog(dialogAfter(result, input.delivery, input.mail));
    },
    onError: (_error, input) =>
      setLinkDialog(choosing(input.delivery, input.mail, "enabled", "failed")),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY }),
  });
  const invite = useMutation({
    mutationFn: (user: AccessAccount): Promise<InvitationResult> =>
      facade.sendInvitation(user.id),
    onMutate: () =>
      setInvitationDialog({
        kind: "confirming",
        busy: "pending",
        notice: "none",
      }),
    onSuccess: (result) => setInvitationDialog(invitationAfter(result)),
    onError: () =>
      setInvitationDialog({
        kind: "confirming",
        busy: "enabled",
        notice: "failed",
      }),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY }),
  });
  const selected = users.data?.accounts.find((user) => user.id === selectedId);
  const linkMail = linkMailOf(users.data);

  const state: UsersState = {
    filterSections: filters.sections,
    list: users.isPending
      ? { kind: "loading" }
      : users.isError
        ? { kind: "failed" }
        : {
            kind: "loaded",
            users: users.data.accounts
              .map(entry)
              .filter((user) =>
                filters.selected("standing").includes(user.standing),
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
    invitation:
      selected !== undefined && !selected.hasPassword && !selected.blocked
        ? "allowed"
        : "not-allowed",
    invitationDialog,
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
      setInvitationDialog({ kind: "closed" });
    },
    onDetailClose: () => {
      setSelectedId(undefined);
      setNotice("none");
    },
    onFilterReset: filters.reset,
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
      setLinkDialog(
        choosing(defaultDelivery(linkMail), linkMail, "enabled", "none"),
      ),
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
        issue.mutate({
          user: selected,
          delivery: linkDialog.delivery,
          mail: linkDialog.mail,
        });
      }
    },
    onLinkClose: () => {
      if (!issue.isPending) {
        setLinkDialog({ kind: "closed" });
      }
    },
    onInvitationOpen: () =>
      setInvitationDialog({
        kind: "confirming",
        busy: "enabled",
        notice: "none",
      }),
    onInvitationSend: () => {
      if (
        selected !== undefined &&
        invitationDialog.kind === "confirming" &&
        invitationDialog.busy === "enabled" &&
        !invite.isPending
      ) {
        invite.mutate(selected);
      }
    },
    onInvitationClose: () => {
      if (!invite.isPending) {
        setInvitationDialog({ kind: "closed" });
      }
    },
  };
}

/** Mail is the default, unless links cannot be mailed now. */
function defaultDelivery(mail: LinkMailState): LinkDeliveryChoice {
  switch (mail.kind) {
    case "available":
      return "mail";
    case "unavailable":
      return "show";
  }
}

/**
 * Whether links can be mailed, as the last loaded list says. Until it is
 * loaded, mail counts as available, so the server decides.
 */
function linkMailOf(
  directory: AccessAccountDirectory | undefined,
): LinkMailState {
  return directory?.linkMail ?? { kind: "available" };
}

function choosing(
  delivery: LinkDeliveryChoice,
  mail: LinkMailState,
  busy: "enabled" | "pending",
  notice: Extract<PasswordLinkDialog, { kind: "choosing" }>["notice"],
): PasswordLinkDialog {
  return { kind: "choosing", delivery, mail, busy, notice };
}

function dialogAfter(
  result: PasswordLinkIssueResult,
  delivery: LinkDeliveryChoice,
  mail: LinkMailState,
): PasswordLinkDialog {
  switch (result.kind) {
    case "shown":
      return { kind: "shown", url: result.url, expiresAt: result.expiresAt };
    case "mailed":
      return { kind: "mailed", expiresAt: result.expiresAt };
    case "mail-failed":
      return {
        kind: "mail-failed",
        reason: result.reason,
        url: result.url,
        expiresAt: result.expiresAt,
      };
    case "mail-unavailable":
      return choosing("show", mail, "enabled", "mail-unavailable");
    case "unknown-account":
      return choosing(delivery, mail, "enabled", "unknown-account");
  }
}

function invitationAfter(result: InvitationResult): InvitationDialog {
  switch (result.kind) {
    case "sent":
      return { kind: "sent", expiresAt: result.expiresAt };
    case "failed":
    case "unavailable":
      return {
        kind: "not-sent",
        reason: result.reason,
        link:
          result.link === null
            ? { kind: "withheld" }
            : { kind: "shown", ...result.link },
      };
    case "has-password":
    case "blocked":
    case "unknown-account":
      return { kind: "confirming", busy: "disabled", notice: result.kind };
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
