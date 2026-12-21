import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgForm } from "../../../../design-system/organisms/form/org-form.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { TemplateMasterDetail } from "../../../../design-system/templates/master-detail/template-master-detail.tsx";
import { semestersMessages } from "../messages/semesters-messages";

/**
 * What the last change brought, shown above the details.
 */
export type ChangeNotice =
  | "none"
  | "saved"
  | "invalid-period"
  | "refused"
  | "failed";

/**
 * Whether the buttons that change data can be pressed, or a change is
 * still running.
 */
export type BusyState = ButtonState;

/**
 * Whether a field is accepted before sending.
 */
export type FieldProblem = "none" | "invalid";

/**
 * A name that may be missing, such as the member of an assignment whose
 * member is gone.
 */
export type KnownName =
  | { readonly kind: "unknown" }
  | { readonly kind: "known"; readonly name: string };

/**
 * A choice of a drop-down.
 */
export type Choice = { readonly value: string; readonly label: string };

/**
 * The semester list: loading, failed, or the semesters.
 */
export type SemesterListState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "loaded";
      readonly semesters: readonly {
        readonly id: string;
        readonly displayName: string;
        readonly startsOn: string;
        readonly endsOn: string;
      }[];
    };

/**
 * A new or existing semester as typed.
 */
export type SemesterForm = {
  readonly displayName: string;
  readonly startsOn: string;
  readonly endsOn: string;
  readonly nameProblem: FieldProblem;
  readonly startsOnProblem: FieldProblem;
  readonly endsOnProblem: FieldProblem;
};

/**
 * The details: nothing chosen, loading, failed, a new semester, or an
 * existing one with its assignments and the form for a new assignment.
 */
export type SemesterDetailState =
  | { readonly kind: "none" }
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "new"; readonly form: SemesterForm }
  | {
      readonly kind: "existing";
      readonly title: string;
      readonly form: SemesterForm;
      readonly assignments: readonly {
        readonly id: string;
        readonly position: KnownName;
        readonly member: KnownName;
      }[];
      readonly positionOptions: readonly Choice[];
      readonly memberOptions: readonly Choice[];
      readonly newPositionId: string;
      readonly newMemberId: string;
    };

/**
 * What the semester administration shows.
 */
export type SemestersState = {
  readonly list: SemesterListState;
  readonly selectedId: string | undefined;
  readonly detail: SemesterDetailState;
  readonly notice: ChangeNotice;
  readonly busy: BusyState;
};

type Messages = (typeof semestersMessages)["de-DE"];

type Props = {
  state: SemestersState;
  navigation: ReactNode;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDisplayNameChange: (value: string) => void;
  onStartsOnChange: (value: string) => void;
  onEndsOnChange: (value: string) => void;
  onSave: () => void;
  onDelete: () => void;
  onNewPositionChange: (positionId: string) => void;
  onNewMemberChange: (memberId: string) => void;
  onAddAssignment: () => void;
  onRemoveAssignment: (assignmentId: string) => void;
};

/**
 * The semesters next to the details of the chosen one: its name and
 * dates, who holds which position, and a form to fill a position.
 */
export function SemestersView(props: Props): ReactElement {
  const messages = useMessages(semestersMessages);
  return (
    <TemplateMasterDetail
      navigation={props.navigation}
      master={
        <>
          <AtomButton
            label={messages.semesters.create}
            appearance="secondary"
            onPress={props.onCreate}
          />
          {semesterList(props.state, messages, props.onSelect)}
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

function semesterList(
  state: SemestersState,
  messages: Messages,
  onSelect: (id: string) => void,
): ReactNode {
  switch (state.list.kind) {
    case "loading":
      return <AtomText text={messages.common.loading} font="body" />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "loaded":
      return (
        <OrgItemList
          label={messages.semesters.list}
          emptyText={messages.semesters.empty}
          items={state.list.semesters.map((semester) => ({
            id: semester.id,
            label: semester.displayName,
            detail: messages.semesters.period(
              semester.startsOn,
              semester.endsOn,
            ),
          }))}
          selectedId={state.selectedId}
          onSelect={onSelect}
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
    case "loading":
      return <AtomText text={messages.common.loading} font="body" />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "new":
      return form(
        messages.semesters.newTitle,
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
          <AtomText
            text={messages.semesters.assignments}
            font="title"
            element="h2"
          />
          <OrgItemList
            label={messages.semesters.assignments}
            emptyText={messages.semesters.assignmentsEmpty}
            items={state.detail.assignments.map((assignment) => ({
              id: assignment.id,
              label: messages.semesters.assignment(
                name(assignment.position, messages),
                name(assignment.member, messages),
              ),
            }))}
            action={{
              label: messages.common.remove,
              onPress: props.onRemoveAssignment,
            }}
          />
          <OrgForm
            title={messages.semesters.addAssignmentTitle}
            titleElement="h2"
            fields={
              <>
                <AtomSelect
                  label={messages.semesters.position}
                  value={state.detail.newPositionId}
                  options={state.detail.positionOptions}
                  onChange={props.onNewPositionChange}
                />
                <AtomSelect
                  label={messages.semesters.member}
                  value={state.detail.newMemberId}
                  options={state.detail.memberOptions}
                  onChange={props.onNewMemberChange}
                />
              </>
            }
            submitLabel={messages.semesters.addAssignment}
            submitState={state.busy}
            onSubmit={props.onAddAssignment}
          />
        </>
      );
  }
}

function form(
  title: string,
  form: SemesterForm,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <OrgForm
      title={title}
      titleElement="h2"
      fields={
        <>
          <MolTextField
            label={messages.common.displayName}
            value={form.displayName}
            onChange={props.onDisplayNameChange}
            autoComplete="off"
            isRequired={true}
            error={fieldError(form.nameProblem, messages.common.nameMissing)}
          />
          <MolTextField
            label={messages.semesters.startsOn}
            value={form.startsOn}
            onChange={props.onStartsOnChange}
            autoComplete="off"
            isRequired={true}
            error={fieldError(
              form.startsOnProblem,
              messages.semesters.dateInvalid,
            )}
          />
          <MolTextField
            label={messages.semesters.endsOn}
            value={form.endsOn}
            onChange={props.onEndsOnChange}
            autoComplete="off"
            isRequired={true}
            error={fieldError(
              form.endsOnProblem,
              messages.semesters.dateInvalid,
            )}
          />
        </>
      }
      submitLabel={messages.common.save}
      submitState={props.state.busy}
      onSubmit={props.onSave}
    />
  );
}

function name(knownName: KnownName, messages: Messages): string {
  switch (knownName.kind) {
    case "unknown":
      return messages.semesters.unknown;
    case "known":
      return knownName.name;
  }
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
