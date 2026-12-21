import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgForm } from "../../../../design-system/organisms/form/org-form.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { TemplateMasterDetail } from "../../../../design-system/templates/master-detail/template-master-detail.tsx";
import { membersMessages } from "../messages/members-messages";
import type { BusyState, ChangeNotice, FieldProblem } from "./members-view";

/**
 * The status list: loading, failed, or the statuses.
 */
export type StatusListState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "loaded";
      readonly statuses: readonly {
        readonly id: string;
        readonly displayName: string;
        readonly isMember: boolean;
      }[];
    };

/**
 * A new or existing status as typed. isMember is "yes" or "no".
 */
export type StatusForm = {
  readonly displayName: string;
  readonly isMember: "yes" | "no";
  readonly nameProblem: FieldProblem;
};

/**
 * The details: nothing chosen, a new status, or an existing one.
 */
export type StatusDetailState =
  | { readonly kind: "none" }
  | { readonly kind: "new"; readonly form: StatusForm }
  | {
      readonly kind: "existing";
      readonly title: string;
      readonly form: StatusForm;
    };

/**
 * What the status administration shows.
 */
export type StatusesState = {
  readonly list: StatusListState;
  readonly selectedId: string | undefined;
  readonly detail: StatusDetailState;
  readonly notice: ChangeNotice;
  readonly busy: BusyState;
};

type Messages = (typeof membersMessages)["de-DE"];

const YES: StatusForm["isMember"] = "yes";
const NO: StatusForm["isMember"] = "no";

/**
 * The membership statuses next to the form of the chosen one.
 */
export function StatusesView(props: {
  state: StatusesState;
  navigation: ReactNode;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDisplayNameChange: (value: string) => void;
  onMove: (id: string, toIndex: number) => void;
  onIsMemberChange: (value: string) => void;
  onSave: () => void;
  onDelete: () => void;
}): ReactElement {
  const messages = useMessages(membersMessages);
  return (
    <TemplateMasterDetail
      navigation={props.navigation}
      master={
        <>
          <AtomButton
            label={messages.statuses.create}
            appearance="secondary"
            onPress={props.onCreate}
          />
          {statusList(props.state, messages, props.onSelect, props.onMove)}
        </>
      }
      detail={
        <>
          {notice(props.state.notice, messages)}
          {detail(props, messages)}
        </>
      }
    />
  );
}

function statusList(
  state: StatusesState,
  messages: Messages,
  onSelect: (id: string) => void,
  onMove: (id: string, toIndex: number) => void,
): ReactNode {
  switch (state.list.kind) {
    case "loading":
      return <AtomText text={messages.common.loading} font="body" />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "loaded":
      return (
        <OrgItemList
          label={messages.statuses.list}
          emptyText={messages.statuses.empty}
          items={state.list.statuses.map((status) => ({
            id: status.id,
            label: status.displayName,
            detail: membership(status.isMember, messages),
          }))}
          selectedId={state.selectedId}
          onSelect={onSelect}
          onMove={onMove}
        />
      );
  }
}

function detail(
  props: Parameters<typeof StatusesView>[0],
  messages: Messages,
): ReactNode {
  const state = props.state;
  switch (state.detail.kind) {
    case "none":
      return (
        <OrgEmptyState
          glyph={glyphs.info}
          title={messages.common.nothingSelectedTitle}
          message={messages.common.nothingSelectedMessage}
        />
      );
    case "new":
      return form(
        messages.statuses.newTitle,
        state.detail.form,
        props,
        messages,
      );
    case "existing":
      return (
        <>
          {form(state.detail.title, state.detail.form, props, messages)}
          <AtomButton
            label={messages.common.delete}
            appearance="danger"
            state={state.busy}
            onPress={props.onDelete}
          />
        </>
      );
  }
}

function form(
  title: string,
  form: StatusForm,
  props: Parameters<typeof StatusesView>[0],
  messages: Messages,
): ReactNode {
  return (
    <OrgForm
      title={title}
      titleElement="h2"
      fields={
        <>
          <MolTextField
            label={messages.statuses.displayName}
            value={form.displayName}
            onChange={props.onDisplayNameChange}
            autoComplete="off"
            isRequired={true}
            error={fieldError(form.nameProblem, messages.statuses.nameMissing)}
          />
          <AtomSelect
            label={messages.statuses.isMember}
            value={form.isMember}
            options={[
              { value: YES, label: messages.statuses.yes },
              { value: NO, label: messages.statuses.no },
            ]}
            onChange={props.onIsMemberChange}
          />
        </>
      }
      submitLabel={messages.common.save}
      submitState={props.state.busy}
      onSubmit={props.onSave}
    />
  );
}

function membership(isMember: boolean, messages: Messages): string {
  switch (isMember) {
    case true:
      return messages.statuses.countsAsMember;
    case false:
      return messages.statuses.countsNotAsMember;
  }
}

function notice(notice: ChangeNotice, messages: Messages): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "saved":
      return <MolNotice tone="info" text={messages.common.saved} />;
    case "refused":
      return <MolNotice tone="danger" text={messages.common.refused} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.failed} />;
  }
}

function fieldError(
  problem: FieldProblem,
  message: string,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "invalid":
      return message;
  }
}
