import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTitleMessage } from "../../../../design-system/molecules/title-message/mol-title-message.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgNameList } from "../../../../design-system/organisms/name-list/org-name-list.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { TemplateMasterDetail } from "../../../../design-system/templates/master-detail/template-master-detail.tsx";
import { accessMessages } from "../messages/access-messages";

/**
 * Whether the buttons that change accounts can be pressed, or a change
 * is still running.
 */
export type UsersBusyState = ButtonState;

/**
 * An account in the list and the details.
 */
export type UserEntry = {
  readonly id: string;
  readonly displayName: string;
  readonly email: string;
  readonly administrator: boolean;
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
 * What the user administration shows.
 */
export type UsersState = {
  readonly list:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "loaded"; readonly users: readonly UserEntry[] };
  readonly selected:
    | { readonly kind: "none" }
    | { readonly kind: "user"; readonly user: UserEntry };
  readonly notice:
    | "none"
    | "saved"
    | "last-administrator"
    | "refused"
    | "failed";
  readonly busy: UsersBusyState;
};

type Messages = (typeof accessMessages)["de-DE"]["users"];

/**
 * The accounts next to the chosen one, where an administrator grants or
 * revokes administration and blocks or unblocks it.
 */
export function UsersView(props: {
  state: UsersState;
  navigation: ReactNode;
  onSelect: (id: string) => void;
  onToggleAdministrator: () => void;
  onToggleBlocked: () => void;
}): ReactElement {
  const messages = useMessages(accessMessages).users;
  return (
    <TemplateMasterDetail
      navigation={props.navigation}
      master={userList(props.state, messages, props.onSelect)}
      detail={
        <>
          {notice(props.state.notice, messages)}
          {detail(props, messages)}
        </>
      }
    />
  );
}

function userList(
  state: UsersState,
  messages: Messages,
  onSelect: (id: string) => void,
): ReactNode {
  switch (state.list.kind) {
    case "loading":
      return <AtomText text={messages.loading} font="body" />;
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
            detail: summary(user, messages),
          }))}
          selectedId={selectedId(state)}
          onSelect={onSelect}
        />
      );
  }
}

function detail(
  props: Parameters<typeof UsersView>[0],
  messages: Messages,
): ReactNode {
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
          />
          <AtomText
            text={administration(selected.user.administrator, messages)}
            font="body"
          />
          <AtomText text={block(selected.user.blocked, messages)} font="body" />
          <AtomButton
            label={administrationAction(selected.user.administrator, messages)}
            appearance="secondary"
            state={props.state.busy}
            onPress={props.onToggleAdministrator}
          />
          <AtomButton
            label={blockAction(selected.user.blocked, messages)}
            appearance="danger"
            state={props.state.busy}
            onPress={props.onToggleBlocked}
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
        </>
      );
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

function summary(user: UserEntry, messages: Messages): string {
  switch (user.standing) {
    case "blocked":
      return messages.blocked;
    case "administrator":
      return messages.administrator;
    case "no-password":
      return messages.noPassword;
    case "active":
      return messages.active;
  }
}

function administration(administrator: boolean, messages: Messages): string {
  switch (administrator) {
    case true:
      return messages.administratorYes;
    case false:
      return messages.administratorNo;
  }
}

function block(blocked: boolean, messages: Messages): string {
  switch (blocked) {
    case true:
      return messages.blockedYes;
    case false:
      return messages.blockedNo;
  }
}

function administrationAction(
  administrator: boolean,
  messages: Messages,
): string {
  switch (administrator) {
    case true:
      return messages.revokeAdministrator;
    case false:
      return messages.grantAdministrator;
  }
}

function blockAction(blocked: boolean, messages: Messages): string {
  switch (blocked) {
    case true:
      return messages.unblock;
    case false:
      return messages.block;
  }
}

function notice(notice: UsersState["notice"], messages: Messages): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "saved":
      return <MolNotice tone="info" text={messages.saved} />;
    case "last-administrator":
      return <MolNotice tone="danger" text={messages.lastAdministrator} />;
    case "refused":
      return <MolNotice tone="danger" text={messages.refused} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}
