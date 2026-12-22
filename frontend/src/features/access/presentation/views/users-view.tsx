import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTitleMessage } from "../../../../design-system/molecules/title-message/mol-title-message.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import {
  type DangerZoneRow,
  OrgDangerZone,
} from "../../../../design-system/organisms/danger-zone/org-danger-zone.tsx";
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
  /** Whether the administration can be granted or revoked: never one's own. */
  readonly canChangeAdministrator: boolean;
  readonly blocked: boolean;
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
};

type Messages = (typeof accessMessages)["de-DE"]["users"];

type Props = {
  state: UsersState;
  navigation: ReactNode;
  /** Whether the danger zone with blocking and administration shows. */
  administers: boolean;
  onSelect: (id: string) => void;
  onFilterChange: (filter: UserFilter) => void;
  onRequest: (change: UserChange) => void;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * The accounts next to the chosen one. Granting or revoking
 * administration and blocking or unblocking sit in a danger zone, shown
 * only to administrators, and each asks first.
 */
export function UsersView(props: Props): ReactElement {
  const messages = useMessages(accessMessages).users;
  return (
    <TemplateMasterDetail
      navigation={
        <>
          {props.navigation}
          <OrgPageHeader
            title={messages.title}
            description={messages.description}
          />
        </>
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
        </>
      );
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
              ...availability(props, user, change, messages),
            },
          }))}
        />
      );
  }
}

/** Whether the change can be started, and why not: one's own administration never. */
function availability(
  props: Props,
  user: UserEntry,
  change: UserChange,
  messages: Messages,
): Pick<DangerZoneRow["action"], "state" | "disabledReason"> {
  switch (change) {
    case "administrator-granted":
    case "administrator-revoked":
      return administration(props, user, messages);
    case "blocked":
    case "unblocked":
      return { state: actionState(props.state.busy) };
  }
}

function administration(
  props: Props,
  user: UserEntry,
  messages: Messages,
): Pick<DangerZoneRow["action"], "state" | "disabledReason"> {
  switch (user.canChangeAdministrator) {
    case true:
      return { state: actionState(props.state.busy) };
    case false:
      return { state: "disabled", disabledReason: messages.ownAdministration };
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
