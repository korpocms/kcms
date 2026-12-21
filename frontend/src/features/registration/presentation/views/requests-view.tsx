import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTitleMessage } from "../../../../design-system/molecules/title-message/mol-title-message.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { TemplateMasterDetail } from "../../../../design-system/templates/master-detail/template-master-detail.tsx";
import { registrationMessages } from "../messages/registration-messages";

/**
 * A request in the list and the details, open or archived.
 */
export type RequestEntry = {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly birthday: Date;
  readonly submittedAt: Date;
  readonly status:
    | { readonly kind: "open" }
    | { readonly kind: "archived"; readonly archivedAt: Date };
};

/**
 * Which requests the list shows.
 */
export type RequestsShown = "open" | "archived";

/**
 * The select value that stands for a new member rather than an existing
 * one.
 */
export const NEW_MEMBER = "";

/**
 * A member the account can be linked to.
 */
export type MemberChoice = {
  readonly id: string;
  readonly name: string;
};

/**
 * What the request administration shows. memberChoice is the chosen
 * member's ID or NEW_MEMBER; members is empty when the caller may not see
 * them.
 */
export type RequestsState = {
  readonly shown: RequestsShown;
  readonly list:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "loaded"; readonly requests: readonly RequestEntry[] };
  readonly selected:
    | { readonly kind: "none" }
    | { readonly kind: "request"; readonly request: RequestEntry };
  readonly memberChoice: string;
  readonly members: readonly MemberChoice[];
  readonly notice:
    | "none"
    | "saved"
    | "email-taken"
    | "member-has-account"
    | "not-permitted"
    | "refused"
    | "failed";
  readonly busy: ButtonState;
};

type Messages = (typeof registrationMessages)["de-DE"]["requests"];

/**
 * The pending registration requests next to the chosen one, from which
 * an account and a member are created, or which is archived.
 */
export function RequestsView(props: {
  state: RequestsState;
  navigation: ReactNode;
  onSelect: (id: string) => void;
  onShowChange: (shown: string) => void;
  onMemberChange: (memberId: string) => void;
  onCreate: () => void;
  onArchive: () => void;
}): ReactElement {
  const messages = useMessages(registrationMessages).requests;
  const format = useFormat();
  return (
    <TemplateMasterDetail
      navigation={props.navigation}
      master={
        <>
          <AtomSelect
            label={messages.show}
            value={props.state.shown}
            options={shownOptions(messages)}
            onChange={props.onShowChange}
          />
          {requestList(props.state, messages, format, props.onSelect)}
        </>
      }
      detail={
        <>
          {notice(props.state.notice, messages)}
          {detail(props, messages, format)}
        </>
      }
    />
  );
}

function requestList(
  state: RequestsState,
  messages: Messages,
  format: Format,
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
          emptyText={emptyText(state.shown, messages)}
          items={state.list.requests.map((request) => ({
            id: request.id,
            label: request.name,
            detail: listDetail(request, messages, format),
          }))}
          selectedId={selectedId(state)}
          onSelect={onSelect}
        />
      );
  }
}

function detail(
  props: Parameters<typeof RequestsView>[0],
  messages: Messages,
  format: Format,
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
    case "request":
      return (
        <>
          <MolTitleMessage
            title={selected.request.name}
            message={selected.request.email}
            titleElement="h2"
          />
          <AtomText
            text={messages.birthday(
              format.date(selected.request.birthday, "long"),
            )}
            font="body"
          />
          <AtomText
            text={messages.submittedOn(
              format.dateTime(selected.request.submittedAt, "long"),
            )}
            font="body"
          />
          {decision(props, selected.request, messages, format)}
        </>
      );
  }
}

function decision(
  props: Parameters<typeof RequestsView>[0],
  request: RequestEntry,
  messages: Messages,
  format: Format,
): ReactNode {
  switch (request.status.kind) {
    case "archived":
      return (
        <AtomText
          text={messages.archivedOn(
            format.dateTime(request.status.archivedAt, "long"),
          )}
          font="body"
        />
      );
    case "open":
      return (
        <>
          <AtomSelect
            label={messages.member}
            value={props.state.memberChoice}
            options={[
              { value: NEW_MEMBER, label: messages.newMember },
              ...props.state.members.map((member) => ({
                value: member.id,
                label: member.name,
              })),
            ]}
            onChange={props.onMemberChange}
          />
          <AtomButton
            label={messages.create}
            appearance="primary"
            state={props.state.busy}
            onPress={props.onCreate}
          />
          <AtomButton
            label={messages.archive}
            appearance="secondary"
            state={props.state.busy}
            onPress={props.onArchive}
          />
        </>
      );
  }
}

function shownOptions(
  messages: Messages,
): readonly { value: RequestsShown; label: string }[] {
  return [
    { value: "open", label: messages.showOpen },
    { value: "archived", label: messages.showArchived },
  ];
}

function emptyText(shown: RequestsShown, messages: Messages): string {
  switch (shown) {
    case "open":
      return messages.empty;
    case "archived":
      return messages.emptyArchived;
  }
}

function listDetail(
  request: RequestEntry,
  messages: Messages,
  format: Format,
): string {
  switch (request.status.kind) {
    case "open":
      return messages.submittedOn(
        format.dateTime(request.submittedAt, "short"),
      );
    case "archived":
      return messages.archivedOn(
        format.dateTime(request.status.archivedAt, "short"),
      );
  }
}

function selectedId(state: RequestsState): string | undefined {
  switch (state.selected.kind) {
    case "none":
      return undefined;
    case "request":
      return state.selected.request.id;
  }
}

function notice(
  notice: RequestsState["notice"],
  messages: Messages,
): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "saved":
      return <MolNotice tone="info" text={messages.saved} />;
    case "email-taken":
      return <MolNotice tone="danger" text={messages.emailTaken} />;
    case "member-has-account":
      return <MolNotice tone="danger" text={messages.memberHasAccount} />;
    case "not-permitted":
      return <MolNotice tone="danger" text={messages.notPermitted} />;
    case "refused":
      return <MolNotice tone="danger" text={messages.refused} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}
