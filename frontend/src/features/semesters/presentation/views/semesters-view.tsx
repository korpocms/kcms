import { OrgListToolbar } from "../../../../design-system/organisms/list-toolbar/org-list-toolbar.tsx";
import type { ReactElement, ReactNode } from "react";
import { useFormat } from "../../../../core/i18n/public-api/format";
import type { MenuAction } from "../../../../design-system/atoms/menu/atom-menu.tsx";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { HighlightRange } from "../../../../design-system/atoms/highlighted-text/atom-highlighted-text.tsx";
import type { QueryMark } from "../../../../design-system/atoms/query-input/atom-query-input.tsx";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolDateField } from "../../../../design-system/molecules/date-field/mol-date-field.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import {
  type DateSectionData,
  type FilterMenuSection,
  labelledDateSections,
  labelledSections,
  type SortSectionData,
} from "../../../../design-system/organisms/filter-menu/org-filter-menu.tsx";
import {
  type ItemListItem,
  OrgItemList,
} from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import {
  OrgRecordPanel,
  type RecordPanelAction,
  type RecordPanelMenu,
} from "../../../../design-system/organisms/record-panel/org-record-panel.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { semestersMessages } from "../messages/semesters-messages";
import type {
  SearchFilterFilter,
  SearchFilterResult,
  SearchFilterCompletion,
  SearchFilterProblem,
} from "../../../../design-system/organisms/search-filter/org-search-filter.tsx";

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

/** Whether no result or some results are only guesses. */
export type Guesses = "none" | "some";

/**
 * A semester found, with the parts of its name that matched, in the
 * guess look when the name only resembles the words.
 */
export type FoundSemesterItem = SemesterItem & {
  readonly highlights: readonly HighlightRange[];
  readonly isGuess: boolean;
};

/**
 * The semester list: loading, failed, empty while there are no
 * semesters at all, nothing found for the query, invalid while the query
 * has problems (PRD 011 shows them instead of results), or the semesters
 * found with the parts of their names that matched. more says whether
 * further semesters can be loaded.
 */
export type SemesterListState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "empty" }
  | { readonly kind: "nothing-found" }
  | { readonly kind: "invalid" }
  | {
      readonly kind: "loaded";
      readonly semesters: readonly FoundSemesterItem[];
      /** Whether some semesters are guesses, which a notice above them says. */
      readonly guesses: Guesses;
      readonly more: MoreEntries;
    };

/**
 * Whether a list can load further entries: none, available, loading, or
 * failed, which offers to try again.
 */
export type MoreEntries = "none" | "available" | "loading" | "failed";

/**
 * The search field above a list: the query as typed, its marks, and the
 * general hint with the address of the same query in the global search,
 * for a part the view does not allow or a problem.
 */
export type SearchFieldState = {
  readonly query: string;
  readonly marks: readonly QueryMark[];
  readonly problems: readonly SearchFilterProblem[];
  readonly completions: readonly SearchFilterCompletion[];
};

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
        /** An Amt has none; a Charge is open until the Convent decides. */
        readonly charge: "none" | "open" | "discharged" | "not-discharged";
        /** Whether the caller may decide or take the decision back. */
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

/** A section of the period menu, without its title. */
export type PeriodSection = Omit<
  Extract<FilterMenuSection, { kind: "multi" }>,
  "title"
>;

/**
 * Which semesters the list shows, by their period, and in which order,
 * as read from the query; custom for a filter or sort the menu cannot
 * show. Every period, newest first, is the default.
 */
export type SemesterFilter = {
  /** The period menu, as the query search builds it from zeitraum:. */
  readonly periodSections: readonly PeriodSection[];
  /** The order menu, as the query search builds it. */
  readonly orderSection: SortSectionData;
  /** The start and end dates, as the query search builds them. */
  readonly dateSections: readonly DateSectionData[];
};

/**
 * What the semester administration shows.
 */
export type SemestersState = {
  readonly search: SearchFieldState;
  readonly list: SemesterListState;
  readonly filter: SemesterFilter;
  readonly selectedId: string | undefined;
  readonly detail: SemesterDetailState;
  readonly dialog: SemesterDialogState;
  readonly notice: ChangeNotice;
  readonly toast: DoneToast;
  readonly busy: BusyState;
};

export type Messages = (typeof semestersMessages)["de-DE"];

type Props = {
  state: SemestersState;
  onSelect: (id: string) => void;
  onDetailClose: () => void;
  /** Opens the page of the chosen semester. */
  onOpenPage: () => void;
  onQueryChange: (query: string) => void;
  onFilterReset: () => void;
  onLoadMore: () => void;
  onCreate: () => void;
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
    <TemplateCollection
      header={{
        title: messages.semesters.title,
        primaryAction: {
          label: messages.semesters.create,
          onPress: props.onCreate,
        },
      }}
      listToolbar={
        <OrgListToolbar
          search={{
            label: messages.semesters.search,
            shortcutLabels: messages.search.shortcut,
            placeholder: messages.semesters.searchExample,
            query: props.state.search.query,
            onQueryChange: props.onQueryChange,
            marks: props.state.search.marks,
            problems: props.state.search.problems,
            completions: props.state.search.completions,
            queryLabels: messages.search,
            // The bar suggests the order's options when typed.
            suggestions: {
              label: messages.search.suggestions,
              items: [],
            },
          }}
          filter={semesterFilter(props, messages)}
          result={semesterResult(props.state.list, messages)}
        />
      }
      content={
        <>
          {pageNotice(props.state, messages)}
          {semesterList(props, messages, period)}
        </>
      }
      overlays={
        <>
          {recordPanel(props, messages, period)}
          {dialog(props, messages)}
          <AtomToast state={toastState(props.state.toast, messages)} />
        </>
      }
    />
  );
}

function recordPanel(
  props: Props,
  messages: Messages,
  period: (semester: SemesterItem) => string,
): ReactNode {
  return (
    <OrgRecordPanel
      isOpen={props.state.selectedId !== undefined}
      title={recordTitle(props.state.detail, messages)}
      description={recordDescription(props.state.detail, period)}
      recordKey={recordKey(props.state.selectedId)}
      closeLabel={messages.common.close}
      onClose={props.onDetailClose}
      expand={{
        label: messages.semesters.expand,
        onExpand: props.onOpenPage,
      }}
      primaryAction={editAction(props, messages)}
      menu={recordMenu(props, messages)}
    >
      {detail(props, messages, period)}
    </OrgRecordPanel>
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
    case "nothing-found":
      // The result line says so and offers the reset.
      return undefined;
    case "invalid":
      return (
        <OrgItemList
          label={messages.semesters.list}
          emptyText={messages.common.queryInvalid}
          items={[]}
        />
      );
    case "loaded":
      return (
        <>
          {guessNotice(list.guesses, messages)}
          <OrgItemList
            label={messages.semesters.list}
            emptyText={messages.semesters.nothingFound}
            items={list.semesters.map((semester) => ({
              id: semester.id,
              label: semester.displayName,
              highlights: semester.highlights,
              isGuess: semester.isGuess,
              detail: period(semester),
              badges: currentBadges(semester, messages.semesters.currentShort),
            }))}
            selectedId={props.state.selectedId}
            onSelect={props.onSelect}
          />
          {moreControls(list.more, messages, props.onLoadMore)}
        </>
      );
  }
}

/** The notice above results of which some are only guesses. */
export function guessNotice(guesses: Guesses, messages: Messages): ReactNode {
  switch (guesses) {
    case "none":
      return null;
    case "some":
      return <MolNotice tone="info" text={messages.common.guessed} />;
  }
}

/** The button that loads further entries of a list, and its failure. */
export function moreControls(
  more: MoreEntries,
  messages: Messages,
  onLoadMore: () => void,
): ReactElement | undefined {
  const button = (state: ButtonState): ReactElement => (
    <AtomButton
      label={messages.common.loadMore}
      appearance="secondary"
      state={state}
      onPress={onLoadMore}
    />
  );
  switch (more) {
    case "none":
      return undefined;
    case "available":
      return button("enabled");
    case "loading":
      return button("pending");
    case "failed":
      return (
        <>
          <MolNotice tone="danger" text={messages.common.loadMoreFailed} />
          {button("enabled")}
        </>
      );
  }
}

/** The result line, which says only that nothing was found. */
function semesterResult(
  list: SemesterListState,
  messages: Messages,
): SearchFilterResult | undefined {
  switch (list.kind) {
    case "loading":
    case "failed":
    case "empty":
    case "invalid":
    case "loaded":
      return undefined;
    case "nothing-found":
      return { text: messages.semesters.nothingFound, isEmpty: true };
  }
}

function semesterFilter(props: Props, messages: Messages): SearchFilterFilter {
  const filter = props.state.filter;
  return {
    ...messages.search.filter,
    sections: [
      ...labelledSections(
        filter.periodSections,
        { period: messages.semesters.period },
        {
          upcoming: periodLabel("upcoming", messages),
          past: periodLabel("past", messages),
        },
      ),
      ...labelledDateSections(
        filter.dateSections,
        messages.semesters.dates,
        messages.search.dates,
      ),
      ...labelledSections(
        [filter.orderSection],
        { sort: messages.common.order },
        { start: messages.semesters.start },
        messages.common.custom,
      ),
    ],
    reset: { label: messages.search.reset, onReset: props.onFilterReset },
  };
}

function periodLabel(period: "upcoming" | "past", messages: Messages): string {
  switch (period) {
    case "upcoming":
      return messages.semesters.upcoming;
    case "past":
      return messages.semesters.past;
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

/** A closed record panel names no record. */
const NO_RECORD = "";

/**
 * The record key of the record panel: the chosen record, or none while
 * nothing is chosen and the panel is closed.
 */
export function recordKey(selectedId: string | undefined): string {
  switch (typeof selectedId) {
    case "string":
      return selectedId;
    case "undefined":
      return NO_RECORD;
  }
}
