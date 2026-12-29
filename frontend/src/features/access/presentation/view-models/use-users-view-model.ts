import { useState } from "react";
import { defineRead, latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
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

const usersRead = (facade: AccessFacade) =>
  defineRead({
    key: ["access", "users"],
    run: (signal) => facade.users(signal),
  });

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
  const cache = useReadCache();
  const reload = (): Promise<void> => cache.invalidate(usersRead(facade).key);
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
  const users = useRead(usersRead(facade));
  const change = useChange({
    run: (input: { user: AccessAccount; change: UserChange }) =>
      apply(facade, input),
    onOutcome: (result, input) => {
      setNotice(noticeOf(result));
      if (result.kind === "done") {
        const key = saves + 1;
        setSaves(key);
        setToast({
          kind: "saved",
          key: String(key),
          change: input.change,
          name: input.user.displayName,
        });
      }
    },
    onSettled: () => {
      setConfirm("none");
      return reload();
    },
  });
  const issue = useChange({
    // Shows the outcome itself and resolves without it: the cache keeps
    // the outcome of a change, and the link must not outlive the dialog.
    run: async (input: {
      user: AccessAccount;
      delivery: LinkDeliveryChoice;
      mail: LinkMailState;
    }) => {
      const result = await facade.issuePasswordLink(
        input.user.id,
        input.delivery,
      );
      setLinkDialog(dialogAfter(result, input.delivery, input.mail));
      return { kind: "shown" };
    },
    onSettled: reload,
  });
  const invite = useChange({
    // Resolves without the outcome, which can carry a link, as above.
    run: async (user: AccessAccount) => {
      setInvitationDialog(
        invitationAfter(await facade.sendInvitation(user.id)),
      );
      return { kind: "shown" };
    },
    onSettled: reload,
  });
  const directory = latestData(users);
  const selected = directory?.accounts.find((user) => user.id === selectedId);
  const linkMail = linkMailOf(directory);
  const list = ((): UsersState["list"] => {
    switch (users.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        return { kind: "failed" };
      case "loaded":
        return {
          kind: "loaded",
          users: users.data.accounts
            .map(entry)
            .filter((user) =>
              filters.selected("standing").includes(user.standing),
            ),
        };
    }
  })();

  const state: UsersState = {
    filterSections: filters.sections,
    list,
    selected:
      selected === undefined
        ? { kind: "none" }
        : { kind: "user", user: entry(selected) },
    notice,
    confirm,
    toast,
    busy: change.isRunning ? "pending" : "enabled",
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
    if (selected !== undefined && !change.isRunning) {
      change.start({ user: selected, change: userChange });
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
      if (!change.isRunning) {
        setConfirm("none");
      }
    },
    onLinkOpen: () =>
      setLinkDialog(
        choosing(defaultDelivery(linkMail), linkMail, "enabled", "none"),
      ),
    onLinkDeliveryChange: (value: string) => {
      if (linkDialog.kind === "choosing" && !issue.isRunning) {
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
        !issue.isRunning
      ) {
        setLinkDialog({ ...linkDialog, busy: "pending", notice: "none" });
        issue.start({
          user: selected,
          delivery: linkDialog.delivery,
          mail: linkDialog.mail,
        });
      }
    },
    onLinkClose: () => {
      if (!issue.isRunning) {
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
        !invite.isRunning
      ) {
        setInvitationDialog({
          kind: "confirming",
          busy: "pending",
          notice: "none",
        });
        invite.start(selected);
      }
    },
    onInvitationClose: () => {
      if (!invite.isRunning) {
        setInvitationDialog({ kind: "closed" });
      }
    },
  };
}

function noticeOf(
  result: ReportedOutcome<AccountChangeResult>,
): UsersState["notice"] {
  switch (result.kind) {
    case "done":
      return "none";
    case "last-administrator":
    case "no-member":
    case "refused":
      return result.kind;
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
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
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
    case "cancelled":
      return choosing(delivery, mail, "enabled", "failed");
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
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
    case "cancelled":
      return { kind: "confirming", busy: "enabled", notice: "failed" };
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
