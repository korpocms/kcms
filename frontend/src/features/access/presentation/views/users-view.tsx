import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { useFormat } from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomBadge } from "../../../../design-system/atoms/badge/atom-badge.tsx";
import { AtomFilterMenu } from "../../../../design-system/atoms/filter-menu/atom-filter-menu.tsx";
import { AtomModal } from "../../../../design-system/atoms/modal/atom-modal.tsx";
import type { TableColumn } from "../../../../design-system/atoms/table/atom-table.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { MolCopyField } from "../../../../design-system/molecules/copy-field/mol-copy-field.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolRadioGroup } from "../../../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { MolTitleMessage } from "../../../../design-system/molecules/title-message/mol-title-message.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import {
  type DangerZoneRow,
  OrgDangerZone,
} from "../../../../design-system/organisms/danger-zone/org-danger-zone.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgDataTable } from "../../../../design-system/organisms/data-table/org-data-table.tsx";
import type { ItemListFilter } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { OrgNameList } from "../../../../design-system/organisms/name-list/org-name-list.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { accessMessages } from "../messages/access-messages";

/**
 * Whether the account can be changed, or a change is still running.
 */
export type UsersBusyState = ButtonState;

/**
 * A change of an account that succeeded.
 */
export type UserChange =
  | "administrator-granted"
  | "administrator-revoked"
  | "blocked"
  | "unblocked";

/**
 * An account in the list and the details.
 */
export type UserEntry = {
  readonly id: string;
  readonly displayName: string;
  readonly email: string;
  readonly administrator: boolean;
  /** Whether its administration and block can be changed: never one's own. */
  readonly canAdminister: boolean;
  readonly blocked: boolean;
  /** Whether a password is set; without one, the invitation is open. */
  readonly hasPassword: boolean;
  /** Ordered by name. */
  readonly groups: readonly {
    readonly name: string;
    /** What the group stands for, such as a status. */
    readonly kind: string;
  }[];
  /** Permission names, ordered by name. */
  readonly permissions: readonly string[];
  readonly standing: "blocked" | "administrator" | "no-password" | "active";
};

/** Every standing an account can have, in the order the filter lists them. */
export const USER_STANDINGS: readonly UserEntry["standing"][] = [
  "active",
  "administrator",
  "no-password",
  "blocked",
];

/** Which accounts the list shows: those of the chosen standings. */
export type UserFilter = {
  readonly standings: readonly UserEntry["standing"][];
};

/**
 * How a password link reaches the account holder.
 */
export type LinkDeliveryChoice = "mail" | "show";

const MAIL: LinkDeliveryChoice = "mail";
const SHOW: LinkDeliveryChoice = "show";

/**
 * Why a password link was not mailed: the instance lacks its main
 * address or a mail server, or the mail server could not be reached or
 * refused the mail.
 */
export type MailProblem =
  | "main-address-missing"
  | "mail-not-configured"
  | "not-delivered";

/**
 * Whether password links can be mailed now, and if not, why.
 */
export type LinkMailState =
  | { readonly kind: "available" }
  | {
      readonly kind: "unavailable";
      readonly reason: Exclude<MailProblem, "not-delivered">;
    };

/**
 * A link to pass on, shown only this once, and when it stops working, or
 * withheld because the user may not see links.
 */
export type PassableLink =
  | {
      readonly kind: "shown";
      readonly url: string;
      readonly expiresAt: Date;
    }
  | { readonly kind: "withheld" };

/**
 * The dialog that issues a password link for the chosen account: closed,
 * choosing the delivery, the link mailed, or the link shown once, also
 * when its mail failed.
 */
export type PasswordLinkDialog =
  | { readonly kind: "closed" }
  | {
      readonly kind: "choosing";
      readonly delivery: LinkDeliveryChoice;
      /** Whether links can be mailed now. */
      readonly mail: LinkMailState;
      readonly busy: ButtonState;
      readonly notice:
        | "none"
        | "mail-unavailable"
        | "unknown-account"
        | "failed";
    }
  | { readonly kind: "mailed"; readonly expiresAt: Date }
  | {
      readonly kind: "shown";
      readonly url: string;
      readonly expiresAt: Date;
    }
  | {
      readonly kind: "mail-failed";
      readonly reason: MailProblem;
      readonly url: string;
      readonly expiresAt: Date;
    };

/**
 * The dialog that sends the chosen account a new invitation: closed,
 * asking first, or its outcome. A failed or unavailable invitation shows
 * its link only to those who may see links.
 */
export type InvitationDialog =
  | { readonly kind: "closed" }
  | {
      readonly kind: "confirming";
      readonly busy: ButtonState;
      readonly notice:
        | "none"
        | "has-password"
        | "blocked"
        | "unknown-account"
        | "failed";
    }
  | { readonly kind: "sent"; readonly expiresAt: Date }
  | {
      readonly kind: "not-sent";
      readonly reason: MailProblem;
      readonly link: PassableLink;
    };

/**
 * What the user administration shows.
 */
export type UsersState = {
  readonly filter: UserFilter;
  readonly list:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "loaded"; readonly users: readonly UserEntry[] };
  readonly selected:
    | { readonly kind: "none" }
    | { readonly kind: "user"; readonly user: UserEntry };
  /** A failed change, shown in place until the next change or selection. */
  readonly notice:
    | "none"
    | "last-administrator"
    | "no-member"
    | "refused"
    | "failed";
  /** The change of the selected account that waits for confirmation. */
  readonly confirm: "none" | UserChange;
  readonly toast:
    | { readonly kind: "none" }
    | {
        readonly kind: "saved";
        readonly key: string;
        readonly change: UserChange;
        readonly name: string;
      };
  readonly busy: UsersBusyState;
  /** Whether the user may issue a password link for the chosen account. */
  readonly linkIssue: "allowed" | "not-allowed";
  readonly linkDialog: PasswordLinkDialog;
  /**
   * Whether the chosen account can be sent a new invitation: it has no
   * password and is not blocked.
   */
  readonly invitation: "allowed" | "not-allowed";
  readonly invitationDialog: InvitationDialog;
};

type Messages = (typeof accessMessages)["de-DE"]["users"];

type Props = {
  state: UsersState;
  /** Whether the danger zone with blocking and administration shows. */
  administers: boolean;
  onSelect: (id: string) => void;
  onDetailClose: () => void;
  onFilterChange: (filter: UserFilter) => void;
  onRequest: (change: UserChange) => void;
  onConfirm: () => void;
  onCancel: () => void;
  onLinkOpen: () => void;
  /** The value of the chosen option, "mail" or "show". */
  onLinkDeliveryChange: (delivery: string) => void;
  onLinkIssue: () => void;
  onLinkClose: () => void;
  onInvitationOpen: () => void;
  onInvitationSend: () => void;
  onInvitationClose: () => void;
};

/**
 * The accounts in a table; the chosen one opens in a side panel. Granting or revoking
 * administration and blocking or unblocking sit in a danger zone, shown
 * only to administrators, and each asks first. Those who may issue
 * password links create one for the chosen account in a dialog, which
 * mails it or shows a link to pass on once. An account whose invitation
 * is open can be sent a new one.
 */
export function UsersView(props: Props): ReactElement {
  const messages = useMessages(accessMessages).users;
  return (
    <TemplateCollection
      header={
        <OrgPageHeader
          title={messages.title}
          description={messages.description}
        />
      }
      toolbar={<AtomFilterMenu {...userFilter(props, messages)} />}
      content={
        <>
          {listNotice(props, messages)}
          {userTable(props, messages)}
        </>
      }
      overlays={
        <>
          {detailPanel(props, messages)}
          {userDialogs(props, messages)}
          <AtomToast state={toast(props.state.toast, messages)} />
        </>
      }
    />
  );
}

function userTable(props: Props, messages: Messages): ReactNode {
  const list = props.state.list;
  switch (list.kind) {
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "loading":
      return (
        <OrgDataTable
          state="loading"
          label={messages.list}
          loadingLabel={messages.loading}
          empty={null}
          columns={userColumns(messages)}
          rows={[]}
        />
      );
    case "loaded":
      return (
        <OrgDataTable
          state="loaded"
          label={messages.list}
          loadingLabel={messages.loading}
          empty={messages.empty}
          columns={userColumns(messages)}
          rows={list.users.map((user) => ({
            id: user.id,
            cells: [
              user.displayName,
              user.email,
              badges(user, messages).map((badge) => (
                <AtomBadge
                  key={badge.label}
                  label={badge.label}
                  tone={badge.tone}
                />
              )),
            ],
          }))}
          onRowAction={props.onSelect}
        />
      );
  }
}

function userColumns(messages: Messages): readonly TableColumn[] {
  return [
    { id: "name", label: messages.name },
    { id: "email", label: messages.email },
    { id: "standing", label: messages.standing },
  ];
}

/** Without an open side panel, notices show above the table. */
function listNotice(props: Props, messages: Messages): ReactNode {
  switch (props.state.selected.kind) {
    case "none":
      return notice(props.state.notice, messages);
    case "user":
      return null;
  }
}

function detailPanel(props: Props, messages: Messages): ReactNode {
  const selected = props.state.selected;
  switch (selected.kind) {
    case "none":
      return null;
    case "user":
      return (
        <AtomModal
          isOpen={true}
          title={selected.user.displayName}
          presentation="side-panel"
          onClose={props.onDetailClose}
          footer={
            <AtomButton
              label={messages.close}
              appearance="secondary"
              onPress={props.onDetailClose}
            />
          }
        >
          {notice(props.state.notice, messages)}
          {record(props, selected.user, messages)}
        </AtomModal>
      );
  }
}

function userFilter(props: Props, messages: Messages): ItemListFilter {
  return {
    label: messages.filter,
    only: messages.onlyFilter,
    sections: [
      {
        kind: "multi",
        id: "standing",
        title: messages.standing,
        selectedIds: props.state.filter.standings,
        defaultIds: USER_STANDINGS,
        options: USER_STANDINGS.map((standing) => ({
          id: standing,
          label: standingLabel(standing, messages),
        })),
        onChange: (ids) =>
          props.onFilterChange({
            standings: USER_STANDINGS.filter((standing) =>
              ids.includes(standing),
            ),
          }),
      },
    ],
    reset: {
      label: messages.resetFilter,
      onReset: () => props.onFilterChange({ standings: USER_STANDINGS }),
    },
  };
}

function standingLabel(
  standing: UserEntry["standing"],
  messages: Messages,
): string {
  switch (standing) {
    case "active":
      return messages.active;
    case "administrator":
      return messages.administrators;
    case "no-password":
      return messages.noPassword;
    case "blocked":
      return messages.blocked;
  }
}

function record(props: Props, user: UserEntry, messages: Messages): ReactNode {
  return (
    <>
      <MolTitleMessage
        title={user.displayName}
        message={user.email}
        titleElement="h2"
        badges={badges(user, messages)}
        action={linkAction(props, messages)}
      />
      {invitationSection(props, messages)}
      <OrgNameList
        title={messages.groups}
        items={user.groups.map((group) => ({
          name: group.name,
          detail: group.kind,
        }))}
        emptyText={messages.noGroups}
      />
      <OrgNameList
        title={messages.permissions}
        items={user.permissions.map((name) => ({ name }))}
        emptyText={messages.noPermissions}
      />
      {dangerZone(props, user, messages)}
    </>
  );
}

/**
 * The dialogs of the chosen account sit beside its side panel, not in it,
 * so the one opened last is also last in the document.
 */
function userDialogs(props: Props, messages: Messages): ReactNode {
  const selected = props.state.selected;
  switch (selected.kind) {
    case "none":
      return null;
    case "user":
      return (
        <>
          {confirmDialog(props, selected.user.displayName, messages)}
          <PasswordLinkDialogView
            dialog={props.state.linkDialog}
            user={selected.user}
            onDeliveryChange={props.onLinkDeliveryChange}
            onIssue={props.onLinkIssue}
            onClose={props.onLinkClose}
          />
          <InvitationDialogView
            dialog={props.state.invitationDialog}
            user={selected.user}
            onSend={props.onInvitationSend}
            onClose={props.onInvitationClose}
          />
        </>
      );
  }
}

/** Creating a password link, for those who may issue one. */
function linkAction(props: Props, messages: Messages): ReactNode {
  switch (props.state.linkIssue) {
    case "not-allowed":
      return null;
    case "allowed":
      return (
        <AtomButton
          label={messages.passwordLink.action}
          appearance="secondary"
          state={actionState(props.state.busy)}
          onPress={props.onLinkOpen}
        />
      );
  }
}

/**
 * The dialog of a password link: the choice of delivery, then the link
 * itself, which is shown only this once.
 */
function PasswordLinkDialogView(props: {
  dialog: PasswordLinkDialog;
  user: UserEntry;
  onDeliveryChange: (delivery: string) => void;
  onIssue: () => void;
  onClose: () => void;
}): ReactElement | null {
  const users = useMessages(accessMessages).users;
  const messages = users.passwordLink;
  const format = useFormat();
  const dialog = props.dialog;
  switch (dialog.kind) {
    case "closed":
      return null;
    case "choosing":
      return (
        <OrgEditDialog
          isOpen={true}
          title={messages.title}
          description={linkDescription(props.user, messages)}
          notice={linkNotice(dialog.notice, messages)}
          fields={
            <MolRadioGroup
              label={messages.delivery}
              value={dialog.delivery}
              onChange={props.onDeliveryChange}
              options={[
                {
                  value: MAIL,
                  label: messages.mail,
                  description: mailHint(dialog.mail, props.user, messages),
                  isDisabled: mailDisabled(dialog.mail),
                },
                {
                  value: SHOW,
                  label: messages.show,
                  description: messages.showHint,
                },
              ]}
            />
          }
          submitLabel={messages.submit}
          cancelLabel={messages.cancel}
          submitState={dialog.busy}
          onSubmit={props.onIssue}
          onClose={props.onClose}
        />
      );
    case "shown":
      return (
        <AtomModal
          isOpen={true}
          title={messages.shownTitle(props.user.displayName)}
          description={messages.shownDescription}
          onClose={props.onClose}
          footer={
            <AtomButton
              label={messages.done}
              appearance="primary"
              onPress={props.onClose}
            />
          }
        >
          <MolCopyField
            label={messages.link}
            value={dialog.url}
            copyLabel={messages.copy}
            copiedLabel={messages.copied}
            hint={messages.validUntil(
              format.dateTime(dialog.expiresAt, "long"),
            )}
          />
        </AtomModal>
      );
    case "mailed":
      return (
        <AtomModal
          isOpen={true}
          title={messages.mailedTitle}
          description={messages.mailedDescription(
            props.user.email,
            format.dateTime(dialog.expiresAt, "long"),
          )}
          onClose={props.onClose}
          footer={
            <AtomButton
              label={messages.done}
              appearance="primary"
              onPress={props.onClose}
            />
          }
        />
      );
    case "mail-failed":
      return (
        <AtomModal
          isOpen={true}
          title={messages.shownTitle(props.user.displayName)}
          description={messages.mailFailedDescription}
          onClose={props.onClose}
          footer={
            <AtomButton
              label={messages.done}
              appearance="primary"
              onPress={props.onClose}
            />
          }
        >
          <MolNotice tone="danger" text={users.mailProblems[dialog.reason]} />
          <MolCopyField
            label={messages.link}
            value={dialog.url}
            copyLabel={messages.copy}
            copiedLabel={messages.copied}
            hint={messages.validUntil(
              format.dateTime(dialog.expiresAt, "long"),
            )}
          />
        </AtomModal>
      );
  }
}

/** The open invitation of an account, which can be sent again. */
function invitationSection(props: Props, messages: Messages): ReactNode {
  switch (props.state.invitation) {
    case "not-allowed":
      return null;
    case "allowed":
      return (
        <OrgDataSection
          title={messages.invitation.section}
          rows={[
            {
              label: messages.invitation.standing,
              value: messages.invitation.open,
            },
          ]}
          action={{
            label: messages.invitation.action,
            onPress: props.onInvitationOpen,
          }}
        />
      );
  }
}

/**
 * The dialog of a new invitation: asking first, then what became of it.
 * A link that was not mailed shows here once, if the user may see links.
 */
function InvitationDialogView(props: {
  dialog: InvitationDialog;
  user: UserEntry;
  onSend: () => void;
  onClose: () => void;
}): ReactElement | null {
  const users = useMessages(accessMessages).users;
  const messages = users.invitation;
  const format = useFormat();
  const dialog = props.dialog;
  const done = (
    <AtomButton
      label={messages.done}
      appearance="primary"
      onPress={props.onClose}
    />
  );
  switch (dialog.kind) {
    case "closed":
      return null;
    case "confirming":
      return (
        <OrgEditDialog
          isOpen={true}
          title={messages.question}
          description={messages.description(
            props.user.displayName,
            props.user.email,
          )}
          notice={invitationNotice(dialog.notice, messages)}
          fields={null}
          submitLabel={messages.send}
          cancelLabel={messages.cancel}
          submitState={dialog.busy}
          onSubmit={props.onSend}
          onClose={props.onClose}
        />
      );
    case "sent":
      return (
        <AtomModal
          isOpen={true}
          title={messages.sentTitle}
          description={messages.sentDescription(
            props.user.email,
            format.dateTime(dialog.expiresAt, "long"),
          )}
          onClose={props.onClose}
          footer={done}
        />
      );
    case "not-sent":
      return (
        <AtomModal
          isOpen={true}
          title={messages.notSentTitle}
          description={users.mailProblems[dialog.reason]}
          onClose={props.onClose}
          footer={done}
        >
          {passableLink(dialog.link, messages, users.passwordLink, format)}
        </AtomModal>
      );
  }
}

type InvitationMessages = Messages["invitation"];

/**
 * The link to pass on, or who can issue one when the user may not see
 * links.
 */
function passableLink(
  link: PassableLink,
  messages: InvitationMessages,
  linkMessages: LinkMessages,
  format: ReturnType<typeof useFormat>,
): ReactNode {
  switch (link.kind) {
    case "withheld":
      return <MolNotice tone="info" text={messages.administratorIssues} />;
    case "shown":
      return (
        <>
          <MolNotice tone="info" text={messages.passOn} />
          <MolCopyField
            label={linkMessages.link}
            value={link.url}
            copyLabel={linkMessages.copy}
            copiedLabel={linkMessages.copied}
            hint={linkMessages.validUntil(
              format.dateTime(link.expiresAt, "long"),
            )}
          />
        </>
      );
  }
}

function invitationNotice(
  notice: Extract<InvitationDialog, { kind: "confirming" }>["notice"],
  messages: InvitationMessages,
): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "has-password":
      return <MolNotice tone="danger" text={messages.hasPassword} />;
    case "blocked":
      return <MolNotice tone="danger" text={messages.blocked} />;
    case "unknown-account":
      return <MolNotice tone="danger" text={messages.unknownAccount} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}

type LinkMessages = Messages["passwordLink"];

function linkDescription(user: UserEntry, messages: LinkMessages): string {
  switch (user.hasPassword) {
    case false:
      return messages.description.activation(user.displayName);
    case true:
      return messages.description.reset(user.displayName);
  }
}

function mailHint(
  mail: LinkMailState,
  user: UserEntry,
  messages: LinkMessages,
): string {
  switch (mail.kind) {
    case "available":
      return messages.mailHint(user.email);
    case "unavailable":
      return messages.mailUnavailable[mail.reason];
  }
}

function mailDisabled(mail: LinkMailState): boolean {
  switch (mail.kind) {
    case "available":
      return false;
    case "unavailable":
      return true;
  }
}

function linkNotice(
  notice: Extract<PasswordLinkDialog, { kind: "choosing" }>["notice"],
  messages: LinkMessages,
): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "mail-unavailable":
      return <MolNotice tone="info" text={messages.mailUnavailableNotice} />;
    case "unknown-account":
      return <MolNotice tone="danger" text={messages.unknownAccount} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}

/** Blocking and administration of the account, for administrators only. */
function dangerZone(
  props: Props,
  user: UserEntry,
  messages: Messages,
): ReactNode {
  switch (props.administers) {
    case false:
      return null;
    case true:
      return (
        <OrgDangerZone
          title={messages.dangerZone}
          rows={changes(user).map((change) => ({
            title: messages.changes[change].title,
            description: messages.changes[change].hint,
            action: {
              label: messages.changes[change].action,
              onPress: () => props.onRequest(change),
              ...availability(props, user, messages),
            },
          }))}
        />
      );
  }
}

/** Whether a change can be started, and why not: never on one's own account. */
function availability(
  props: Props,
  user: UserEntry,
  messages: Messages,
): Pick<DangerZoneRow["action"], "state" | "disabledReason"> {
  switch (user.canAdminister) {
    case true:
      return { state: actionState(props.state.busy) };
    case false:
      return { state: "disabled", disabledReason: messages.ownAccount };
  }
}

/**
 * The changes the account allows: the opposite of its administration and
 * of its block.
 */
function changes(user: UserEntry): readonly UserChange[] {
  return [
    ...opposite(
      user.administrator,
      "administrator-revoked",
      "administrator-granted",
    ),
    ...opposite(user.blocked, "unblocked", "blocked"),
  ];
}

function opposite(
  isSet: boolean,
  unset: UserChange,
  set: UserChange,
): readonly UserChange[] {
  switch (isSet) {
    case true:
      return [unset];
    case false:
      return [set];
  }
}

function confirmDialog(
  props: Props,
  name: string,
  messages: Messages,
): ReactNode {
  const change = props.state.confirm;
  switch (change) {
    case "none":
      return null;
    case "administrator-granted":
    case "administrator-revoked":
    case "blocked":
    case "unblocked":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.changes[change].question}
          description={messages.changes[change].description(name)}
          confirmLabel={messages.changes[change].action}
          cancelLabel={messages.cancel}
          confirmState={props.state.busy}
          onConfirm={props.onConfirm}
          onClose={props.onCancel}
        />
      );
  }
}

/**
 * While a change runs, no other can start.
 */
function actionState(busy: UsersBusyState): ButtonState {
  switch (busy) {
    case "enabled":
      return "enabled";
    case "disabled":
    case "pending":
      return "disabled";
  }
}

/**
 * A missing password shows as a badge; blocked and administrator have
 * their own.
 */
function passwordBadge(
  user: UserEntry,
  messages: Messages,
): readonly { label: string; tone: "warning" }[] {
  switch (user.standing) {
    case "no-password":
      return [{ label: messages.noPassword, tone: "warning" }];
    case "blocked":
    case "administrator":
    case "active":
      return [];
  }
}

function badges(
  user: UserEntry,
  messages: Messages,
): readonly { label: string; tone: "primary" | "danger" | "warning" }[] {
  return [
    ...marked(user.administrator, messages.administrator, "primary"),
    ...marked(user.blocked, messages.blocked, "danger"),
    ...passwordBadge(user, messages),
  ];
}

function marked<const Tone>(
  isMarked: boolean,
  label: string,
  tone: Tone,
): readonly { label: string; tone: Tone }[] {
  switch (isMarked) {
    case true:
      return [{ label, tone }];
    case false:
      return [];
  }
}

function toast(state: UsersState["toast"], messages: Messages): ToastState {
  switch (state.kind) {
    case "none":
      return { status: "none" };
    case "saved":
      return {
        status: "shown",
        key: state.key,
        message: changed(state.change, state.name, messages),
      };
  }
}

function changed(change: UserChange, name: string, messages: Messages): string {
  switch (change) {
    case "administrator-granted":
      return messages.administratorGranted(name);
    case "administrator-revoked":
      return messages.administratorRevoked(name);
    case "blocked":
      return messages.blockedDone(name);
    case "unblocked":
      return messages.unblockedDone(name);
  }
}

function notice(notice: UsersState["notice"], messages: Messages): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "last-administrator":
      return <MolNotice tone="danger" text={messages.lastAdministrator} />;
    case "no-member":
      return <MolNotice tone="danger" text={messages.noMember} />;
    case "refused":
      return <MolNotice tone="danger" text={messages.refused} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}
