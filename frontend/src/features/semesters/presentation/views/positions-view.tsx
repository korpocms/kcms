import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgForm } from "../../../../design-system/organisms/form/org-form.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { TemplateMasterDetail } from "../../../../design-system/templates/master-detail/template-master-detail.tsx";
import { semestersMessages } from "../messages/semesters-messages";
import type { BusyState, ChangeNotice, FieldProblem } from "./semesters-view";

/**
 * The position list: loading, failed, or the positions.
 */
export type PositionListState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "loaded";
      readonly positions: readonly {
        readonly id: string;
        readonly displayName: string;
      }[];
    };

/**
 * A new or existing position as typed.
 */
export type PositionForm = {
  readonly displayName: string;
  readonly nameProblem: FieldProblem;
};

/**
 * The details: nothing chosen, a new position, or an existing one.
 */
export type PositionDetailState =
  | { readonly kind: "none" }
  | { readonly kind: "new"; readonly form: PositionForm }
  | {
      readonly kind: "existing";
      readonly title: string;
      readonly form: PositionForm;
    };

/**
 * What the position administration shows.
 */
export type PositionsState = {
  readonly list: PositionListState;
  readonly selectedId: string | undefined;
  readonly detail: PositionDetailState;
  readonly notice: ChangeNotice;
  readonly busy: BusyState;
};

type Messages = (typeof semestersMessages)["de-DE"];

type Props = {
  state: PositionsState;
  navigation: ReactNode;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDisplayNameChange: (value: string) => void;
  onMove: (id: string, toIndex: number) => void;
  onSave: () => void;
  onDelete: () => void;
};

/**
 * The positions next to the form of the chosen one.
 */
export function PositionsView(props: Props): ReactElement {
  const messages = useMessages(semestersMessages);
  return (
    <TemplateMasterDetail
      navigation={props.navigation}
      master={
        <>
          <AtomButton
            label={messages.positions.create}
            appearance="secondary"
            onPress={props.onCreate}
          />
          {positionList(props.state, messages, props.onSelect, props.onMove)}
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

function positionList(
  state: PositionsState,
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
          label={messages.positions.list}
          emptyText={messages.positions.empty}
          items={state.list.positions.map((position) => ({
            id: position.id,
            label: position.displayName,
          }))}
          selectedId={state.selectedId}
          onSelect={onSelect}
          onMove={onMove}
        />
      );
  }
}

function detail(props: Props, messages: Messages): ReactNode {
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
        messages.positions.newTitle,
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
  form: PositionForm,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <OrgForm
      title={title}
      titleElement="h2"
      fields={
        <MolTextField
          label={messages.common.displayName}
          value={form.displayName}
          onChange={props.onDisplayNameChange}
          autoComplete="off"
          isRequired={true}
          error={fieldError(form.nameProblem, messages.common.nameMissing)}
        />
      }
      submitLabel={messages.common.save}
      submitState={props.state.busy}
      onSubmit={props.onSave}
    />
  );
}

function notice(notice: ChangeNotice, messages: Messages): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "saved":
      return <MolNotice tone="info" text={messages.common.saved} />;
    case "invalid-period":
      return <MolNotice tone="danger" text={messages.common.invalidPeriod} />;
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
