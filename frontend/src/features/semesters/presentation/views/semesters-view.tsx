import { OrgListToolbar } from "../../../../design-system/organisms/list-toolbar/org-list-toolbar.tsx";
import type { ReactElement, ReactNode } from "react";
import { useFormat } from "../../../../core/i18n/public-api/format";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { HighlightRange } from "../../../../design-system/atoms/highlighted-text/atom-highlighted-text.tsx";
import type { QueryMark } from "../../../../design-system/atoms/query-input/atom-query-input.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolDateField } from "../../../../design-system/molecules/date-field/mol-date-field.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import {
  type DateSectionData,
  type FilterMenuSection,
  labelledDateSections,
  labelledSections,
  type SortSectionData,
} from "../../../../design-system/organisms/filter-menu/org-filter-menu.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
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

/** The open dialog: none, or creating a semester. */
export type SemesterDialogState =
  | { readonly kind: "none" }
  | { readonly kind: "create"; readonly form: SemesterForm };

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
  readonly dialog: SemesterDialogState;
  readonly notice: ChangeNotice;
  readonly toast: DoneToast;
  readonly busy: BusyState;
};

export type Messages = (typeof semestersMessages)["de-DE"];

type Props = {
  state: SemestersState;
  onSelect: (id: string) => void;
  onQueryChange: (query: string) => void;
  onFilterReset: () => void;
  onLoadMore: () => void;
  onCreate: () => void;
  onDisplayNameChange: (value: string) => void;
  onStartsOnChange: (value: string) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
  /** The record panel of the chosen semester. */
  record: ReactNode;
};

/**
 * The semesters next to the record of the chosen one, and the dialog
 * that creates one.
 */
export function SemestersView(props: Props): ReactElement {
  const messages = useMessages(semestersMessages);
  const period = useSemesterPeriod();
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
          {props.record}
          {dialog(props, messages)}
          <AtomToast state={toastState(props.state.toast, messages)} />
        </>
      }
    />
  );
}

/** The period of a semester, as the list and the record show it. */
export function useSemesterPeriod(): (semester: SemesterItem) => string {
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
  return (semester) =>
    messages.semesters.periodText(
      format.date(day(semester.startsOn), "short"),
      endText(semester.end),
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
  switch (state.dialog.kind) {
    case "none":
      return null;
    case "create":
      return (
        <OrgEditDialog
          isOpen={true}
          notice={changeNotice(state.notice, messages)}
          submitLabel={messages.common.save}
          cancelLabel={messages.common.cancel}
          submitState={state.busy}
          onSubmit={props.onDialogSubmit}
          onClose={props.onDialogClose}
          title={messages.semesters.newTitle}
          fields={semesterFields(state.dialog.form, props, messages)}
        />
      );
  }
}

/** The fields of a new or edited semester. */
export function semesterFields(
  form: SemesterForm,
  props: {
    readonly onDisplayNameChange: (value: string) => void;
    readonly onStartsOnChange: (value: string) => void;
  },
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

function pageNotice(state: SemestersState, messages: Messages): ReactNode {
  switch (state.dialog.kind) {
    case "none":
      return changeNotice(state.notice, messages);
    case "create":
      return null;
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
