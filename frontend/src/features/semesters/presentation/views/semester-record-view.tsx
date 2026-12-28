import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { MenuAction } from "../../../../design-system/atoms/menu/atom-menu.tsx";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import {
  type ItemListItem,
  OrgItemList,
} from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import {
  OrgRecordPanel,
  type RecordPanelAction,
  type RecordPanelMenu,
} from "../../../../design-system/organisms/record-panel/org-record-panel.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { semestersMessages } from "../messages/semesters-messages";
import {
  type BusyState,
  type ChangeNotice,
  type Choice,
  changeNotice,
  type DoneToast,
  type KnownName,
  type Messages,
  recordKey,
  type SemesterForm,
  type SemesterItem,
  semesterFields,
  toastState,
  useSemesterPeriod,
} from "./semesters-view";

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
        /** An Amt has none; a Charge is open until the Convent decides. */
        readonly charge: "none" | "open" | "discharged" | "not-discharged";
        /** Whether the caller may decide or take the decision back. */
        readonly canDischarge: boolean;
      }[];
    };

/**
 * The open dialog of the record: none, editing the semester, filling a
 * position, or confirming that the semester is deleted or an assignment
 * removed.
 */
export type SemesterRecordDialogState =
  | { readonly kind: "none" }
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

/** What the record panel of a semester shows; closed without selectedId. */
export type SemesterRecordState = {
  readonly selectedId: string | undefined;
  readonly detail: SemesterDetailState;
  readonly dialog: SemesterRecordDialogState;
  readonly notice: ChangeNotice;
  readonly toast: DoneToast;
  readonly busy: BusyState;
};

type Props = {
  state: SemesterRecordState;
  onClose: () => void;
  /** Opens the page of the semester, the record at full size. */
  onOpenPage: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAssign: () => void;
  onRemoveAssignment: (assignmentId: string) => void;
  /** Null takes the decision back. */
  onDischarge: (assignmentId: string, isDischarged: boolean | null) => void;
  onDisplayNameChange: (value: string) => void;
  onStartsOnChange: (value: string) => void;
  onPositionChange: (positionId: string) => void;
  onMemberChange: (memberId: string) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/**
 * The record panel of a semester, wherever it opens: its period, who
 * holds which position, and the dialogs that change them.
 */
export function SemesterRecordView(props: Props): ReactElement {
  const messages = useMessages(semestersMessages);
  const period = useSemesterPeriod();
  return (
    <TemplateEmbedded
      content={null}
      overlay={
        <>
          <OrgRecordPanel
            isOpen={props.state.selectedId !== undefined}
            title={recordTitle(props.state.detail, messages)}
            description={recordDescription(props.state.detail, period)}
            recordKey={recordKey(props.state.selectedId)}
            closeLabel={messages.common.close}
            onClose={props.onClose}
            expand={{
              label: messages.semesters.expand,
              onExpand: props.onOpenPage,
            }}
            primaryAction={editAction(props, messages)}
            menu={recordMenu(props, messages)}
          >
            {recordNotice(props.state, messages)}
            {detail(props, messages, period)}
          </OrgRecordPanel>
          {dialog(props, messages)}
        </>
      }
      toast={<AtomToast state={toastState(props.state.toast, messages)} />}
    />
  );
}

function recordTitle(detail: SemesterDetailState, messages: Messages): string {
  switch (detail.kind) {
    case "none":
    case "loading":
    case "failed":
      return messages.semesters.record;
    case "existing":
      return detail.semester.displayName;
  }
}

function recordDescription(
  detail: SemesterDetailState,
  period: (semester: SemesterItem) => string,
): string | undefined {
  switch (detail.kind) {
    case "none":
    case "loading":
    case "failed":
      return undefined;
    case "existing":
      return period(detail.semester);
  }
}

/** A semester is changed once it is loaded. */
function editAction(
  props: Props,
  messages: Messages,
): RecordPanelAction | undefined {
  switch (props.state.detail.kind) {
    case "none":
    case "loading":
    case "failed":
      return undefined;
    case "existing":
      return { label: messages.common.edit, onPress: props.onEdit };
  }
}

function recordMenu(
  props: Props,
  messages: Messages,
): RecordPanelMenu | undefined {
  const detail = props.state.detail;
  switch (detail.kind) {
    case "none":
    case "loading":
    case "failed":
      return undefined;
    case "existing":
      return {
        label: messages.semesters.actions(detail.semester.displayName),
        actions: [
          {
            label: messages.common.delete,
            onPress: props.onDelete,
            isDanger: true,
          },
        ],
      };
  }
}

/** A change that was not done says so in the record, unless a dialog does. */
function recordNotice(
  state: SemesterRecordState,
  messages: Messages,
): ReactNode {
  switch (state.dialog.kind) {
    case "none":
    case "delete":
    case "remove":
      return changeNotice(state.notice, messages);
    case "edit":
    case "assign":
      return null;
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
      return null;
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
        </>
      );
    }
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

function name(knownName: KnownName, messages: Messages): string {
  switch (knownName.kind) {
    case "unknown":
      return messages.semesters.unknown;
    case "known":
      return knownName.name;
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
  const decided = (
    badge: string,
    tone: "success" | "danger",
  ): ItemListItem => ({
    id: assignment.id,
    label,
    badges: [{ label: badge, tone }],
    actions: {
      label: messages.semesters.assignmentActions(label),
      groups: [
        [
          {
            id: "undo-decision",
            label: messages.semesters.undoDecision,
            onAction: () => props.onDischarge(assignment.id, null),
            isDisabled: !assignment.canDischarge,
          },
        ],
        [remove],
      ],
    },
  });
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
    case "open":
      return {
        id: assignment.id,
        label,
        badges: [{ label: messages.semesters.undecided, tone: "warning" }],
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
              {
                id: "refuse-discharge",
                label: messages.semesters.refuseDischarge,
                onAction: () => props.onDischarge(assignment.id, false),
                isDisabled: !assignment.canDischarge,
              },
            ],
            [remove],
          ],
        },
      };
    case "discharged":
      return decided(messages.semesters.discharged, "success");
    case "not-discharged":
      return decided(messages.semesters.notDischarged, "danger");
  }
}
