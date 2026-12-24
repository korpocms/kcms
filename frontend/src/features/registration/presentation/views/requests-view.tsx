import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomModal } from "../../../../design-system/atoms/modal/atom-modal.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomPopover } from "../../../../design-system/atoms/popover/atom-popover.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolCopyField } from "../../../../design-system/molecules/copy-field/mol-copy-field.tsx";
import { MolRadioGroup } from "../../../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { MolTitleMessage } from "../../../../design-system/molecules/title-message/mol-title-message.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import {
  type DataSectionRow,
  OrgDataSection,
} from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { OrgForm } from "../../../../design-system/organisms/form/org-form.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateMasterDetail } from "../../../../design-system/templates/master-detail/template-master-detail.tsx";
import { registrationMessages } from "../messages/registration-messages";
import {
  type FilterMenuProps,
  OrgFilterMenu,
} from "../../../../design-system/organisms/filter-menu/org-filter-menu.tsx";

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
 * Which requests the list shows, and in which order of the date each
 * row shows: open ones by submission, oldest first by default; archived
 * ones by archiving, newest first by default.
 */
export type RequestsFilter = {
  readonly shown: RequestsShown;
  readonly order: "oldest" | "newest";
};

/**
 * What deciding on an open request does: create an account with a new
 * member, create one for an existing member, or archive the request.
 */
export type RequestDecision = "create" | "link" | "archive";

const CREATE: RequestDecision = "create";
const LINK: RequestDecision = "link";
const ARCHIVE: RequestDecision = "archive";

/**
 * A member the account can be linked to.
 */
export type MemberChoice = {
  readonly id: string;
  readonly name: string;
};

/**
 * A decision that just succeeded, shown once as a toast: an archived or
 * restored request, or a created account whose invitation was mailed
 * with a link valid until expiresAt. key names one occurrence, so the
 * same decision twice shows the toast twice.
 */
export type RequestsToast =
  | { readonly kind: "none" }
  | {
      readonly kind: "done";
      readonly key: string;
      readonly decision: "archived" | "restored";
    }
  | {
      readonly kind: "created";
      readonly key: string;
      readonly expiresAt: Date;
    };

/**
 * Whether accepting a request mails the invitation now, and if not, why.
 */
export type InvitationMailState =
  | { readonly kind: "available" }
  | {
      readonly kind: "unavailable";
      readonly reason: "main-address-missing" | "mail-not-configured";
    };

/**
 * Why the invitation of a new account was not mailed.
 */
export type InvitationProblem =
  | "main-address-missing"
  | "mail-not-configured"
  | "not-delivered"
  | "not-issued";

/**
 * The activation link of a new account to pass on, shown only this
 * once, or withheld because the user may not see links.
 */
export type PassableLink =
  | {
      readonly kind: "shown";
      readonly url: string;
      readonly expiresAt: Date;
    }
  | { readonly kind: "withheld" };

/**
 * The dialog after an account was created whose invitation was not
 * mailed: why, and the link to pass on or who can issue one.
 */
export type InvitationDialog =
  | { readonly kind: "closed" }
  | {
      readonly kind: "not-sent";
      readonly reason: InvitationProblem;
      readonly link: PassableLink;
    };

/**
 * What the request administration shows. review is open while the
 * decision panel is. memberChoice is the ID of the member a linked
 * account gets, or empty without members; members is empty when the
 * caller may not see them. statusChoice and since are the first status
 * of a new member and the day it takes effect. invitationMail warns before an account is
 * created whose invitation cannot be mailed; invitation shows what
 * became of an invitation that was not mailed. confirmArchive is open
 * while archiving waits for confirmation.
 */
export type RequestsState = {
  readonly filter: RequestsFilter;
  readonly list:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "loaded"; readonly requests: readonly RequestEntry[] };
  readonly selected:
    | { readonly kind: "none" }
    | { readonly kind: "request"; readonly request: RequestEntry };
  readonly review: "closed" | "open";
  readonly decision: RequestDecision;
  readonly memberChoice: string;
  readonly members: readonly MemberChoice[];
  readonly statusChoice: string;
  readonly statuses: readonly MemberChoice[];
  readonly since: string;
  readonly sinceProblem: "none" | "invalid";
  readonly invitationMail: InvitationMailState;
  readonly invitation: InvitationDialog;
  readonly notice:
    | "none"
    | "email-taken"
    | "member-has-account"
    | "not-permitted"
    | "refused"
    | "failed";
  readonly confirmArchive: "closed" | "open";
  readonly toast: RequestsToast;
  readonly busy: ButtonState;
};

type Messages = (typeof registrationMessages)["de-DE"]["requests"];

type Props = {
  state: RequestsState;
  onSelect: (id: string) => void;
  onDetailClose: () => void;
  onFilterChange: (filter: RequestsFilter) => void;
  onReviewOpenChange: (isOpen: boolean) => void;
  onDecisionChange: (decision: string) => void;
  onMemberChange: (memberId: string) => void;
  onStatusChange: (statusId: string) => void;
  onSinceChange: (since: string) => void;
  onDecide: () => void;
  onArchiveConfirm: () => void;
  onArchiveCancel: () => void;
  onRestore: () => void;
  onInvitationClose: () => void;
};

/**
 * The pending registration requests next to the chosen one. A panel at
 * the top right decides on it: an account with a new or an existing
 * member, or archiving after a confirmation. The panel warns when the
 * new account's invitation cannot be mailed; an invitation that was not
 * mailed is shown in a dialog afterwards. An archived request can be
 * restored.
 */
export function RequestsView(props: Props): ReactElement {
  const messages = useMessages(registrationMessages).requests;
  const format = useFormat();
  return (
    <TemplateMasterDetail
      navigation={
        <OrgPageHeader title={messages.title} description={messages.lead} />
      }
      master={requestList(props, messages, format)}
      detail={
        <>
          {notice(props.state.notice, messages)}
          {detail(props, messages, format)}
        </>
      }
      narrowPanel={{
        isOpen: selectedId(props.state) !== undefined,
        title: messages.title,
        closeLabel: messages.backToList,
        onClose: props.onDetailClose,
      }}
      overlays={
        <>
          <AtomToast state={toast(props.state.toast, messages, format)} />
          <InvitationDialogView
            dialog={props.state.invitation}
            onClose={props.onInvitationClose}
          />
        </>
      }
    />
  );
}

function requestList(
  props: Props,
  messages: Messages,
  format: Format,
): ReactNode {
  const state = props.state;
  switch (state.list.kind) {
    case "loading":
      return (
        <OrgItemList
          label={messages.list}
          emptyText={emptyTitle(state.filter.shown, messages)}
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
          emptyText={emptyTitle(state.filter.shown, messages)}
          items={state.list.requests.map((request) => ({
            id: request.id,
            label: request.name,
            detail: listDetail(request, messages, format),
          }))}
          selectedId={selectedId(state)}
          onSelect={props.onSelect}
          filter={<OrgFilterMenu {...requestsFilter(props, messages)} />}
        />
      );
  }
}

function detail(props: Props, messages: Messages, format: Format): ReactNode {
  const selected = props.state.selected;
  switch (selected.kind) {
    case "none":
      return placeholder(props.state, messages);
    case "request":
      return (
        <>
          <MolTitleMessage
            title={selected.request.name}
            message={selected.request.email}
            titleElement="h2"
            badges={[statusBadge(selected.request, messages)]}
            action={decision(props, selected.request, messages)}
          />
          <OrgDataSection
            title={messages.details}
            rows={detailRows(selected.request, messages, format)}
          />
          <OrgConfirmDialog
            isOpen={isOpen(props.state.confirmArchive)}
            title={messages.archiveConfirmTitle}
            description={messages.archiveConfirmDescription(
              selected.request.name,
            )}
            confirmLabel={messages.archive}
            cancelLabel={messages.cancel}
            confirmState={props.state.busy}
            onConfirm={props.onArchiveConfirm}
            onClose={props.onArchiveCancel}
          />
        </>
      );
  }
}

function placeholder(state: RequestsState, messages: Messages): ReactNode {
  switch (state.list.kind) {
    case "loading":
      return <AtomSkeleton shape="block" />;
    case "failed":
      return null;
    case "loaded":
      switch (state.list.requests.length > 0) {
        case true:
          return (
            <OrgEmptyState
              glyph={glyphs.info}
              title={messages.nothingSelectedTitle}
              message={messages.nothingSelectedMessage}
            />
          );
        case false:
          return (
            <OrgEmptyState
              glyph={glyphs.check}
              title={emptyTitle(state.filter.shown, messages)}
              message={emptyMessage(state.filter.shown, messages)}
            />
          );
      }
  }
}

function statusBadge(
  request: RequestEntry,
  messages: Messages,
): { label: string; tone: "primary" | "neutral" } {
  switch (request.status.kind) {
    case "open":
      return { label: messages.statusOpen, tone: "primary" };
    case "archived":
      return { label: messages.statusArchived, tone: "neutral" };
  }
}

function detailRows(
  request: RequestEntry,
  messages: Messages,
  format: Format,
): readonly DataSectionRow[] {
  const rows: DataSectionRow[] = [
    { label: messages.email, value: request.email },
    { label: messages.birthday, value: format.date(request.birthday, "long") },
    {
      label: messages.submittedAt,
      value: format.dateTime(request.submittedAt, "long"),
    },
  ];
  switch (request.status.kind) {
    case "open":
      return rows;
    case "archived":
      return [
        ...rows,
        {
          label: messages.archivedAt,
          value: format.dateTime(request.status.archivedAt, "long"),
        },
      ];
  }
}

function decision(
  props: Props,
  request: RequestEntry,
  messages: Messages,
): ReactNode {
  switch (request.status.kind) {
    case "archived":
      return (
        <AtomButton
          label={messages.restore}
          appearance="secondary"
          state={props.state.busy}
          onPress={props.onRestore}
        />
      );
    case "open":
      return (
        <AtomPopover
          label={messages.decide}
          glyph={glyphs.check}
          isOpen={isOpen(props.state.review)}
          onOpenChange={props.onReviewOpenChange}
        >
          <OrgForm
            title={messages.decisionTitle}
            titleElement="h3"
            notice={mailWarning(props.state, messages)}
            fields={
              <>
                <MolRadioGroup
                  label={messages.decision}
                  value={props.state.decision}
                  options={[
                    {
                      value: CREATE,
                      label: messages.newMember,
                      description: messages.newMemberDescription,
                    },
                    {
                      value: LINK,
                      label: messages.linkMember,
                      description: messages.linkMemberDescription,
                      isDisabled: props.state.members.length === 0,
                    },
                    {
                      value: ARCHIVE,
                      label: messages.archive,
                      description: messages.archiveDescription,
                    },
                  ]}
                  onChange={props.onDecisionChange}
                />
                {memberSelect(props, messages)}
              </>
            }
            submitLabel={messages.submit}
            submitState={props.state.busy}
            onSubmit={props.onDecide}
          />
        </AtomPopover>
      );
  }
}

function memberSelect(props: Props, messages: Messages): ReactNode {
  switch (props.state.decision) {
    case "archive":
      return null;
    case "create":
      return (
        <>
          <AtomSelect
            label={messages.status}
            value={props.state.statusChoice}
            options={props.state.statuses.map((status) => ({
              value: status.id,
              label: status.name,
            }))}
            onChange={props.onStatusChange}
          />
          <MolTextField
            label={messages.sinceLabel}
            value={props.state.since}
            onChange={props.onSinceChange}
            isRequired={true}
            error={sinceError(props.state.sinceProblem, messages)}
          />
        </>
      );
    case "link":
      return (
        <AtomSelect
          label={messages.member}
          value={props.state.memberChoice}
          options={props.state.members.map((member) => ({
            value: member.id,
            label: member.name,
          }))}
          onChange={props.onMemberChange}
        />
      );
  }
}

function sinceError(
  problem: RequestsState["sinceProblem"],
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "invalid":
      return messages.sinceInvalid;
  }
}

function isOpen(confirm: "closed" | "open"): boolean {
  switch (confirm) {
    case "open":
      return true;
    case "closed":
      return false;
  }
}

/**
 * A warning in the decision panel when creating an account mails no
 * invitation; archiving mails nothing anyway.
 */
function mailWarning(state: RequestsState, messages: Messages): ReactNode {
  switch (state.decision) {
    case "archive":
      return null;
    case "create":
    case "link":
      switch (state.invitationMail.kind) {
        case "available":
          return null;
        case "unavailable":
          return (
            <MolNotice
              tone="info"
              text={messages.invitationUnavailable[state.invitationMail.reason]}
            />
          );
      }
  }
}

/**
 * What became of an invitation that was not mailed: why, then the link
 * to pass on once, or who can issue one.
 */
function InvitationDialogView(props: {
  dialog: InvitationDialog;
  onClose: () => void;
}): ReactElement | null {
  const messages = useMessages(registrationMessages).requests.invitation;
  const format = useFormat();
  const dialog = props.dialog;
  switch (dialog.kind) {
    case "closed":
      return null;
    case "not-sent":
      return (
        <AtomModal
          isOpen={true}
          title={messages.notSentTitle}
          description={messages.problems[dialog.reason]}
          onClose={props.onClose}
          footer={
            <AtomButton
              label={messages.done}
              appearance="primary"
              onPress={props.onClose}
            />
          }
        >
          {passableLink(dialog.link, messages, format)}
        </AtomModal>
      );
  }
}

function passableLink(
  link: PassableLink,
  messages: Messages["invitation"],
  format: Format,
): ReactNode {
  switch (link.kind) {
    case "withheld":
      return <MolNotice tone="info" text={messages.administratorIssues} />;
    case "shown":
      return (
        <>
          <MolNotice tone="info" text={messages.passOn} />
          <MolCopyField
            label={messages.link}
            value={link.url}
            copyLabel={messages.copy}
            copiedLabel={messages.copied}
            hint={messages.validUntil(format.dateTime(link.expiresAt, "long"))}
          />
        </>
      );
  }
}

function toast(
  toast: RequestsToast,
  messages: Messages,
  format: Format,
): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "done":
      return {
        status: "shown",
        key: toast.key,
        message: doneMessage(toast.decision, messages),
      };
    case "created":
      return {
        status: "shown",
        key: toast.key,
        message: messages.created(format.dateTime(toast.expiresAt, "long")),
      };
  }
}

function doneMessage(
  decision: "archived" | "restored",
  messages: Messages,
): string {
  switch (decision) {
    case "archived":
      return messages.archived;
    case "restored":
      return messages.restored;
  }
}

function requestsFilter(props: Props, messages: Messages): FilterMenuProps {
  const filter = props.state.filter;
  const shown = ["open", "archived"] as const;
  return {
    label: messages.filter,
    only: messages.onlyFilter,
    selectAll: messages.selectAll,
    sections: [
      // Open and archived requests are two lists with their own actions
      // and order, so the list shows one of them, not both.
      {
        kind: "single",
        id: "shown",
        title: messages.shown,
        selectedId: filter.shown,
        options: shown.map((value) => ({
          id: value,
          label: shownLabel(value, messages),
          onSelect: () => props.onFilterChange({ ...filter, shown: value }),
        })),
      },
      {
        kind: "single",
        id: "order",
        title: messages.order,
        selectedId: filter.order,
        options: orders(filter.shown).map((order) => ({
          id: order,
          label: orderLabel(order, messages),
          onSelect: () => props.onFilterChange({ ...filter, order }),
        })),
      },
    ],
    reset: {
      label: messages.resetFilter,
      onReset: () => props.onFilterChange({ shown: "open", order: "oldest" }),
    },
  };
}

/** The default order of the shown requests comes first. */
function orders(shown: RequestsShown): readonly RequestsFilter["order"][] {
  switch (shown) {
    case "open":
      return ["oldest", "newest"];
    case "archived":
      return ["newest", "oldest"];
  }
}

function orderLabel(
  order: RequestsFilter["order"],
  messages: Messages,
): string {
  switch (order) {
    case "oldest":
      return messages.oldestFirst;
    case "newest":
      return messages.newestFirst;
  }
}

function shownLabel(shown: RequestsShown, messages: Messages): string {
  switch (shown) {
    case "open":
      return messages.showOpen;
    case "archived":
      return messages.showArchived;
  }
}

function emptyTitle(shown: RequestsShown, messages: Messages): string {
  switch (shown) {
    case "open":
      return messages.empty;
    case "archived":
      return messages.emptyArchived;
  }
}

function emptyMessage(shown: RequestsShown, messages: Messages): string {
  switch (shown) {
    case "open":
      return messages.emptyMessage;
    case "archived":
      return messages.emptyArchivedMessage;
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
