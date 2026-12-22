import type { ReactElement, ReactNode } from "react";
import { useFormat } from "../../../../core/i18n/public-api/format";
import type { MenuAction } from "../../../../design-system/atoms/menu/atom-menu.tsx";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolDateField } from "../../../../design-system/molecules/date-field/mol-date-field.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { MolTitleMessage } from "../../../../design-system/molecules/title-message/mol-title-message.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgDangerZone } from "../../../../design-system/organisms/danger-zone/org-danger-zone.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import {
  type ItemListFilter,
  type ItemListItem,
  OrgItemList,
} from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateMasterDetail } from "../../../../design-system/templates/master-detail/template-master-detail.tsx";
import { semestersMessages } from "../messages/semesters-messages";

/**
 * Why the last change was not done, shown in the open dialog or on the
 * page.
 */
export type ChangeNotice =
  | "none"
  | "start-taken"
  | "own-charge"
  | "refused"
  | "failed";

/**
 * What a change that was done did, told by a short toast.
 */
export type DoneChange =
  | "saved"
  | "deleted"
  | "removed"
  | "archived"
  | "restored";

/**
 * The toast of the last change that was done; a new key shows it again.
 */
export type DoneToast =
  | { readonly kind: "none" }
  | {
      readonly kind: "shown";
      readonly key: number;
      readonly change: DoneChange;
    };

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
 * The last day of a semester, YYYY-MM-DD, or none while it is the newest
 * one, which is open until the next semester starts.
 */
export type SemesterEnd =
  | { readonly kind: "open" }
  | { readonly kind: "day"; readonly day: string };

/**
 * A semester of the list, its start YYYY-MM-DD. It lasts until the next
 * semester starts.
 */
export type SemesterItem = {
  readonly id: string;
  readonly displayName: string;
  readonly startsOn: string;
  readonly end: SemesterEnd;
  readonly isCurrent: boolean;
};

/**
 * The semester list: loading, failed, empty, or the semesters.
 */
export type SemesterListState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "empty" }
  | { readonly kind: "loaded"; readonly semesters: readonly SemesterItem[] };

/**
 * A new or existing semester as typed. It has only a start; its end is
 * the start of the next semester.
 */
export type SemesterForm = {
  readonly displayName: string;
  readonly startsOn: string;
  readonly nameProblem: FieldProblem;
  readonly startsOnProblem: FieldProblem;
};

/**
 * The details: nothing chosen, loading, failed, or the chosen semester
 * with who holds which position.
 */
export type SemesterDetailState =
  | { readonly kind: "none" }
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "existing";
      readonly semester: SemesterItem;
      readonly assignments: readonly {
        readonly id: string;
        readonly position: KnownName;
        readonly member: KnownName;
        /** An Amt has none; a Charge is pending until discharged. */
        readonly charge: "none" | "pending" | "discharged";
        /** Whether the caller may discharge the Charge or take that back. */
        readonly canDischarge: boolean;
      }[];
    };

/**
 * The open dialog: none, creating or editing a semester, filling a
 * position, or confirming that a semester is deleted or an assignment
 * removed.
 */
export type SemesterDialogState =
  | { readonly kind: "none" }
  | { readonly kind: "create"; readonly form: SemesterForm }
  | { readonly kind: "edit"; readonly form: SemesterForm }
  | {
      readonly kind: "assign";
      readonly positionOptions: readonly Choice[];
      readonly memberOptions: readonly Choice[];
      readonly positionId: string;
      readonly memberId: string;
    }
  | { readonly kind: "delete"; readonly name: string }
  | {
      readonly kind: "remove";
      readonly position: KnownName;
      readonly member: KnownName;
    };

export const SEMESTER_PERIODS = ["upcoming", "past"] as const;

/**
 * Which semesters the list shows, by their periods, and in which order.
 */
export type SemesterFilter = {
  readonly periods: readonly (typeof SEMESTER_PERIODS)[number][];
  readonly order: "newest" | "oldest";
};

/** Every period, newest first. */
export const DEFAULT_SEMESTER_FILTER: SemesterFilter = {
  periods: SEMESTER_PERIODS,
  order: "newest",
};

/**
 * What the semester administration shows.
 */
export type SemestersState = {
  readonly list: SemesterListState;
  readonly filter: SemesterFilter;
  readonly selectedId: string | undefined;
  readonly detail: SemesterDetailState;
  readonly dialog: SemesterDialogState;
  readonly notice: ChangeNotice;
  readonly toast: DoneToast;
  readonly busy: BusyState;
};

type Messages = (typeof semestersMessages)["de-DE"];

type Props = {
  state: SemestersState;
  onSelect: (id: string) => void;
  onFilterChange: (filter: SemesterFilter) => void;
  onCreate: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAssign: () => void;
  onRemoveAssignment: (assignmentId: string) => void;
  onDischarge: (assignmentId: string, isDischarged: boolean) => void;
  onDisplayNameChange: (value: string) => void;
  onStartsOnChange: (value: string) => void;
  onPositionChange: (positionId: string) => void;
  onMemberChange: (memberId: string) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/**
 * The semesters next to the chosen one: its period, who holds which
 * position, and the dialogs that change them.
 */
export function SemestersView(props: Props): ReactElement {
  const messages = useMessages(semestersMessages);
  const format = useFormat();
  const endText = (end: SemesterEnd): string => {
    switch (end.kind) {
      case "open":
        return messages.semesters.open;
      case "day":
        return format.date(day(end.day), "short");
    }
  };
  const period = (semester: SemesterItem): string =>
    messages.semesters.periodText(
      format.date(day(semester.startsOn), "short"),
      endText(semester.end),
    );
  return (
    <TemplateMasterDetail
      navigation={
        <OrgPageHeader
          title={messages.semesters.title}
          description={messages.semesters.description}
          primaryAction={{
            label: messages.semesters.create,
            onPress: props.onCreate,
          }}
        />
      }
      master={semesterList(props, messages, period)}
      detail={
        <>
          {pageNotice(props.state, messages)}
          {detail(props, messages, period)}
          {dialog(props, messages)}
          <AtomToast state={toastState(props.state.toast, messages)} />
        </>
      }
    />
  );
}

/** A date of the form YYYY-MM-DD as the start of that day where the reader is. */
function day(date: string): Date {
  return new Date(`${date}T00:00`);
}

function semesterList(
  props: Props,
  messages: Messages,
  period: (semester: SemesterItem) => string,
): ReactNode {
  const list = props.state.list;
  switch (list.kind) {
    case "loading":
      return (
        <OrgItemList
          label={messages.semesters.list}
          emptyText={messages.semesters.empty}
          items={[]}
          loadingLabel={messages.common.loading}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "empty":
      return (
        <OrgEmptyState
          glyph={glyphs.info}
          title={messages.semesters.emptyTitle}
          message={messages.semesters.emptyMessage}
          action={{ label: messages.semesters.create, onPress: props.onCreate }}
        />
      );
    case "loaded":
      return (
        <OrgItemList
          label={messages.semesters.list}
          emptyText={messages.semesters.empty}
          items={list.semesters.map((semester) => ({
            id: semester.id,
            label: semester.displayName,
            detail: period(semester),
            badges: currentBadges(semester, messages.semesters.currentShort),
          }))}
          selectedId={props.state.selectedId}
          onSelect={props.onSelect}
          filter={semesterFilter(props, messages)}
        />
      );
  }
}

function semesterFilter(props: Props, messages: Messages): ItemListFilter {
  const filter = props.state.filter;
  const orders = ["newest", "oldest"] as const;
  return {
    label: messages.common.filter,
    only: messages.common.onlyFilter,
    sections: [
      {
        kind: "multi",
        id: "period",
        title: messages.semesters.period,
        selectedIds: filter.periods,
        defaultIds: SEMESTER_PERIODS,
        options: SEMESTER_PERIODS.map((value) => ({
          id: value,
          label: periodLabel(value, messages),
        })),
        onChange: (ids) =>
          props.onFilterChange({
            ...filter,
            periods: SEMESTER_PERIODS.filter((value) => ids.includes(value)),
          }),
      },
      {
        kind: "single",
        id: "order",
        title: messages.common.order,
        selectedId: filter.order,
        options: orders.map((value) => ({
          id: value,
          label: orderLabel(value, messages),
          onSelect: () => props.onFilterChange({ ...filter, order: value }),
        })),
      },
    ],
    reset: {
      label: messages.common.resetFilter,
      onReset: () => props.onFilterChange(DEFAULT_SEMESTER_FILTER),
    },
  };
}

function periodLabel(
  period: SemesterFilter["periods"][number],
  messages: Messages,
): string {
  switch (period) {
    case "upcoming":
      return messages.semesters.upcoming;
    case "past":
      return messages.semesters.past;
  }
}

function orderLabel(
  order: SemesterFilter["order"],
  messages: Messages,
): string {
  switch (order) {
    case "newest":
      return messages.semesters.newestFirst;
    case "oldest":
      return messages.semesters.oldestFirst;
  }
}

function detail(
  props: Props,
  messages: Messages,
  period: (semester: SemesterItem) => string,
): ReactNode {
  const state = props.state;
  switch (state.detail.kind) {
    case "none":
      return nothingSelected(state.list, messages);
    case "loading":
      return (
        <>
          <AtomSkeleton shape="line" label={messages.common.loading} />
          <AtomSkeleton shape="block" />
          <AtomSkeleton shape="block" />
        </>
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "existing": {
      const semester = state.detail.semester;
      return (
        <>
          <MolTitleMessage
            title={semester.displayName}
            message={period(semester)}
            badges={currentBadges(semester, messages.semesters.current)}
          />
          <OrgDataSection
            title={messages.semesters.list}
            rows={[
              {
                label: messages.common.displayName,
                value: semester.displayName,
              },
              {
                label: messages.semesters.period,
                value: period(semester),
              },
            ]}
            action={{ label: messages.common.edit, onPress: props.onEdit }}
          />
          <OrgDataSection
            title={messages.semesters.assignments}
            rows={[]}
            action={{
              label: messages.semesters.addAssignment,
              onPress: props.onAssign,
            }}
          />
          {assignmentGroups(state.detail.assignments, props, messages)}
          <OrgDangerZone
            title={messages.common.dangerZone}
            rows={[
              {
                title: messages.semesters.delete,
                description: messages.semesters.deleteHint,
                action: {
                  label: messages.common.delete,
                  onPress: props.onDelete,
                  state: dangerState(state.busy),
                },
              },
            ]}
          />
        </>
      );
    }
  }
}

function nothingSelected(
  list: SemesterListState,
  messages: Messages,
): ReactNode {
  switch (list.kind) {
    case "empty":
    case "failed":
      return null;
    case "loading":
    case "loaded":
      return (
        <OrgEmptyState
          glyph={glyphs.info}
          title={messages.common.nothingSelectedTitle}
          message={messages.common.nothingSelectedMessage}
        />
      );
  }
}

/** The badge that marks the current semester, with the given text. */
function currentBadges(
  semester: SemesterItem,
  label: string,
): readonly { label: string; tone: BadgeToneRole }[] {
  switch (semester.isCurrent) {
    case true:
      return [{ label, tone: "primary" }];
    case false:
      return [];
  }
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  const edit = {
    isOpen: true,
    notice: changeNotice(state.notice, messages),
    submitLabel: messages.common.save,
    cancelLabel: messages.common.cancel,
    submitState: state.busy,
    onSubmit: props.onDialogSubmit,
    onClose: props.onDialogClose,
  };
  const confirm = {
    isOpen: true,
    cancelLabel: messages.common.cancel,
    confirmState: state.busy,
    onConfirm: props.onDialogSubmit,
    onClose: props.onDialogClose,
  };
  switch (state.dialog.kind) {
    case "none":
      return null;
    case "create":
      return (
        <OrgEditDialog
          {...edit}
          title={messages.semesters.newTitle}
          fields={semesterFields(state.dialog.form, props, messages)}
        />
      );
    case "edit":
      return (
        <OrgEditDialog
          {...edit}
          title={messages.semesters.editTitle}
          fields={semesterFields(state.dialog.form, props, messages)}
        />
      );
    case "assign":
      return (
        <OrgEditDialog
          {...edit}
          title={messages.semesters.addAssignmentTitle}
          submitLabel={messages.semesters.addAssignment}
          fields={
            <>
              <AtomSelect
                label={messages.semesters.position}
                value={state.dialog.positionId}
                options={state.dialog.positionOptions}
                onChange={props.onPositionChange}
              />
              <AtomSelect
                label={messages.semesters.member}
                value={state.dialog.memberId}
                options={state.dialog.memberOptions}
                onChange={props.onMemberChange}
              />
            </>
          }
        />
      );
    case "delete":
      return (
        <OrgConfirmDialog
          {...confirm}
          title={messages.semesters.deleteTitle}
          description={messages.semesters.deleteDescription(state.dialog.name)}
          confirmLabel={messages.common.delete}
        />
      );
    case "remove":
      return (
        <OrgConfirmDialog
          {...confirm}
          title={messages.semesters.removeTitle}
          description={messages.semesters.removeDescription(
            name(state.dialog.position, messages),
            name(state.dialog.member, messages),
          )}
          confirmLabel={messages.common.remove}
        />
      );
  }
}

function semesterFields(
  form: SemesterForm,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <>
      <MolTextField
        label={messages.common.displayName}
        value={form.displayName}
        onChange={props.onDisplayNameChange}
        autoComplete="off"
        isRequired={true}
        error={fieldError(form.nameProblem, messages.common.nameMissing)}
      />
      <MolDateField
        label={messages.semesters.startsOn}
        value={form.startsOn}
        onChange={props.onStartsOnChange}
        isRequired={true}
        hint={messages.semesters.startsOnHint}
        error={fieldError(form.startsOnProblem, messages.semesters.dateInvalid)}
      />
    </>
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

function pageNotice(state: SemestersState, messages: Messages): ReactNode {
  switch (state.dialog.kind) {
    case "none":
    case "delete":
    case "remove":
      return changeNotice(state.notice, messages);
    case "create":
    case "edit":
    case "assign":
      return null;
  }
}

/** Chargen first, then Ämter, each under its heading. */
function assignmentGroups(
  assignments: readonly AssignmentEntry[],
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <>
      <AtomText text={messages.semesters.charges} font="label" element="h3" />
      <OrgItemList
        label={messages.semesters.charges}
        emptyText={messages.semesters.chargesEmpty}
        items={assignments
          .filter((entry) => entry.charge !== "none")
          .map((assignment) => assignmentItem(assignment, props, messages))}
      />
      <AtomText text={messages.semesters.offices} font="label" element="h3" />
      <OrgItemList
        label={messages.semesters.offices}
        emptyText={messages.semesters.officesEmpty}
        items={assignments
          .filter((entry) => entry.charge === "none")
          .map((assignment) => assignmentItem(assignment, props, messages))}
      />
    </>
  );
}

type AssignmentEntry = Extract<
  SemesterDetailState,
  { kind: "existing" }
>["assignments"][number];

function assignmentItem(
  assignment: AssignmentEntry,
  props: Props,
  messages: Messages,
): ItemListItem {
  const label = messages.semesters.assignment(
    name(assignment.position, messages),
    name(assignment.member, messages),
  );
  const remove: MenuAction = {
    id: "remove",
    label: messages.common.remove,
    onAction: () => props.onRemoveAssignment(assignment.id),
    appearance: "danger",
  };
  switch (assignment.charge) {
    case "none":
      return {
        id: assignment.id,
        label,
        actions: {
          label: messages.semesters.assignmentActions(label),
          groups: [[remove]],
        },
      };
    case "pending":
      return {
        id: assignment.id,
        label,
        badges: [{ label: messages.semesters.notDischarged, tone: "warning" }],
        actions: {
          label: messages.semesters.assignmentActions(label),
          groups: [
            [
              {
                id: "discharge",
                label: messages.semesters.discharge,
                onAction: () => props.onDischarge(assignment.id, true),
                isDisabled: !assignment.canDischarge,
              },
            ],
            [remove],
          ],
        },
      };
    case "discharged":
      return {
        id: assignment.id,
        label,
        badges: [{ label: messages.semesters.discharged, tone: "success" }],
        actions: {
          label: messages.semesters.assignmentActions(label),
          groups: [
            [
              {
                id: "undo-discharge",
                label: messages.semesters.undoDischarge,
                onAction: () => props.onDischarge(assignment.id, false),
                isDisabled: !assignment.canDischarge,
              },
            ],
            [remove],
          ],
        },
      };
  }
}

/**
 * The notice of a change that was not done.
 */
export function changeNotice(
  notice: ChangeNotice,
  messages: Messages,
): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "start-taken":
      return <MolNotice tone="danger" text={messages.common.startTaken} />;
    case "own-charge":
      return <MolNotice tone="danger" text={messages.common.ownCharge} />;
    case "refused":
      return <MolNotice tone="danger" text={messages.common.refused} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.failed} />;
  }
}

/**
 * The toast of the last change that was done.
 */
export function toastState(toast: DoneToast, messages: Messages): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "shown":
      return {
        status: "shown",
        key: String(toast.key),
        message: doneText(toast.change, messages),
      };
  }
}

function doneText(change: DoneChange, messages: Messages): string {
  switch (change) {
    case "saved":
      return messages.common.saved;
    case "deleted":
      return messages.common.deleted;
    case "removed":
      return messages.common.removed;
    case "archived":
      return messages.common.archived;
    case "restored":
      return messages.common.restored;
  }
}

/**
 * The state of a danger zone button: pressable unless a change is
 * running, whose progress the confirm dialog shows.
 */
export function dangerState(busy: BusyState): ButtonState {
  switch (busy) {
    case "enabled":
      return "enabled";
    case "disabled":
    case "pending":
      return "disabled";
  }
}

/**
 * The error of a field, if it has a problem.
 */
export function fieldError(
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
