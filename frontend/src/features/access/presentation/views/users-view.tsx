import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { useFormat } from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomModal } from "../../../../design-system/atoms/modal/atom-modal.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolCopyField } from "../../../../design-system/molecules/copy-field/mol-copy-field.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolRadioGroup } from "../../../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { MolTitleMessage } from "../../../../design-system/molecules/title-message/mol-title-message.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import {
  type DangerZoneRow,
  OrgDangerZone,
} from "../../../../design-system/organisms/danger-zone/org-danger-zone.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import {
  type ItemListFilter,
  OrgItemList,
} from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { OrgNameList } from "../../../../design-system/organisms/name-list/org-name-list.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateMasterDetail } from "../../../../design-system/templates/master-detail/template-master-detail.tsx";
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

/**
 * Which accounts the list shows: all, or those of one standing. The
 * first value is the default.
 */
export type UserFilter = {
  readonly standing: "all" | UserEntry["standing"];
};

/**
 * How a password link reaches the account holder.
 */
export type LinkDeliveryChoice = "mail" | "show";

const MAIL: LinkDeliveryChoice = "mail";
const SHOW: LinkDeliveryChoice = "show";

/**
 * The dialog that issues a password link for the chosen account: closed,
 * choosing the delivery, or showing the issued link once.
 */
export type PasswordLinkDialog =
  | { readonly kind: "closed" }
  | {
      readonly kind: "choosing";
      readonly delivery: LinkDeliveryChoice;
      /** Whether the installation can send e-mail. */
      readonly mail: "available" | "unavailable";
      readonly busy: ButtonState;
      readonly notice:
        | "none"
        | "mail-unavailable"
        | "unknown-account"
        | "failed";
    }
  | {
      readonly kind: "shown";
      readonly url: string;
      readonly expiresAt: Date;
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
  readonly notice: "none" | "last-administrator" | "refused" | "failed";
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
};

type Messages = (typeof accessMessages)["de-DE"]["users"];

type Props = {
  state: UsersState;
  /** Whether the danger zone with blocking and administration shows. */
  administers: boolean;
  onSelect: (id: string) => void;
  onFilterChange: (filter: UserFilter) => void;
  onRequest: (change: UserChange) => void;
  onConfirm: () => void;
  onCancel: () => void;
  onLinkOpen: () => void;
  /** The value of the chosen option, "mail" or "show". */
  onLinkDeliveryChange: (delivery: string) => void;
  onLinkIssue: () => void;
  onLinkClose: () => void;
};

/**
 * The accounts next to the chosen one. Granting or revoking
 * administration and blocking or unblocking sit in a danger zone, shown
 * only to administrators, and each asks first. Those who may issue
 * password links create one for the chosen account in a dialog, which
 * shows a link to pass on once.
 */
export function UsersView(props: Props): ReactElement {
  const messages = useMessages(accessMessages).users;
  return (
    <TemplateMasterDetail
      navigation={
        <OrgPageHeader
          title={messages.title}
          description={messages.description}
        />
      }
      master={userList(props, messages)}
      detail={
        <>
          {notice(props.state.notice, messages)}
          {detail(props, messages)}
          <AtomToast state={toast(props.state.toast, messages)} />
        </>
      }
    />
  );
}

function userList(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  switch (state.list.kind) {
    case "loading":
      return (
        <OrgItemList
          label={messages.list}
          emptyText={messages.empty}
          items={[]}
          loadingLabel={messages.loading}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "loaded":
      return (
        <OrgItemList
          label={messages.list}
          emptyText={messages.empty}
          items={state.list.users.map((user) => ({
            id: user.id,
            label: user.displayName,
            detail: user.email,
            badges: badges(user, messages),
          }))}
          selectedId={selectedId(state)}
          onSelect={props.onSelect}
          filter={userFilter(props, messages)}
        />
      );
  }
}

function userFilter(props: Props, messages: Messages): ItemListFilter {
  const standings = [
    "all",
    "active",
    "administrator",
    "no-password",
    "blocked",
  ] as const;
  return {
    label: messages.filter,
    sections: [
      {
        id: "standing",
        title: messages.standing,
        selectedId: props.state.filter.standing,
        options: standings.map((standing) => ({
          id: standing,
          label: standingLabel(standing, messages),
          onSelect: () => props.onFilterChange({ standing }),
        })),
      },
    ],
    reset: {
      label: messages.resetFilter,
      onReset: () => props.onFilterChange({ standing: "all" }),
    },
  };
}

function standingLabel(
  standing: UserFilter["standing"],
  messages: Messages,
): string {
  switch (standing) {
    case "all":
      return messages.allStandings;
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

function detail(props: Props, messages: Messages): ReactNode {
  switch (props.state.list.kind) {
    case "loading":
      return <AtomSkeleton shape="block" />;
    case "failed":
      return null;
    case "loaded":
      return record(props, messages);
  }
}

function record(props: Props, messages: Messages): ReactNode {
  const selected = props.state.selected;
  switch (selected.kind) {
    case "none":
      return (
        <OrgEmptyState
          glyph={glyphs.info}
          title={messages.nothingSelectedTitle}
          message={messages.nothingSelectedMessage}
        />
      );
    case "user":
      return (
        <>
          <MolTitleMessage
            title={selected.user.displayName}
            message={selected.user.email}
            titleElement="h2"
            badges={badges(selected.user, messages)}
            action={linkAction(props, messages)}
          />
          <OrgNameList
            title={messages.groups}
            items={selected.user.groups.map((group) => ({
              name: group.name,
              detail: group.kind,
            }))}
            emptyText={messages.noGroups}
          />
          <OrgNameList
            title={messages.permissions}
            items={selected.user.permissions.map((name) => ({ name }))}
            emptyText={messages.noPermissions}
          />
          {dangerZone(props, selected.user, messages)}
          {confirmDialog(props, selected.user.displayName, messages)}
          <PasswordLinkDialogView
            dialog={props.state.linkDialog}
            user={selected.user}
            onDeliveryChange={props.onLinkDeliveryChange}
            onIssue={props.onLinkIssue}
            onClose={props.onLinkClose}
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
  const messages = useMessages(accessMessages).users.passwordLink;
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
  mail: "available" | "unavailable",
  user: UserEntry,
  messages: LinkMessages,
): string {
  switch (mail) {
    case "available":
      return messages.mailHint(user.email);
    case "unavailable":
      return messages.mailUnavailable;
  }
}

function mailDisabled(mail: "available" | "unavailable"): boolean {
  switch (mail) {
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

function selectedId(state: UsersState): string | undefined {
  switch (state.selected.kind) {
    case "none":
      return undefined;
    case "user":
      return state.selected.user.id;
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
    case "refused":
      return <MolNotice tone="danger" text={messages.refused} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}
