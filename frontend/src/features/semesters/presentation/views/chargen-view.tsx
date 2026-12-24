import { Fragment, type ReactElement, type ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type FilterMenuSection,
  OrgFilterMenu,
} from "../../../../design-system/organisms/filter-menu/org-filter-menu.tsx";
import {
  AtomHighlightedText,
  type HighlightRange,
} from "../../../../design-system/atoms/highlighted-text/atom-highlighted-text.tsx";
import type { TableSort } from "../../../../design-system/atoms/table/atom-table.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolQueryField } from "../../../../design-system/molecules/query-field/mol-query-field.tsx";
import { OrgDataTable } from "../../../../design-system/organisms/data-table/org-data-table.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { semestersMessages } from "../messages/semesters-messages";
import {
  customOption,
  type Messages,
  type Guesses,
  guessNotice,
  type MoreEntries,
  moreControls,
  type SearchFieldState,
  searchHint,
} from "./semesters-view";

/** A name as found, with the parts that matched the words. */
export type FoundName = {
  readonly name: string;
  readonly highlights: readonly HighlightRange[];
};

/**
 * One row of the table: who held which position in which semester. The
 * member is unknown if they are gone. An Amt is never discharged. look
 * shows the matched parts as a match or, for a guess, in the guess look.
 */
export type ChargenRow = {
  readonly id: string;
  readonly look: "match" | "guess";
  readonly semester: FoundName;
  /** The Kürzel of a Charge, written behind its name; an Amt has none. */
  readonly position: FoundName & {
    readonly abbreviation:
      | { readonly kind: "none" }
      | { readonly kind: "abbreviation"; readonly text: string };
  };
  readonly member:
    | { readonly kind: "unknown" }
    | (FoundName & {
        readonly kind: "known";
        readonly id: string;
      });
  readonly discharged: "office" | "yes" | "no";
};

/**
 * The table: loading, failed, empty while no position was ever held,
 * nothing found for the query, invalid while the query has problems (PRD
 * 011 shows them instead of results), or the rows found with how many
 * there are in all. more says whether further rows can be loaded.
 */
export type ChargenTableState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "empty" }
  | { readonly kind: "nothing-found" }
  | { readonly kind: "invalid" }
  | {
      readonly kind: "loaded";
      readonly rows: readonly ChargenRow[];
      /** Whether some rows are guesses, which a notice above them says. */
      readonly guesses: Guesses;
      readonly total: number;
      readonly more: MoreEntries;
    };

/** A column the table can be sorted by. */
export type ChargenColumn = "semester" | "position" | "member";

/**
 * What the filter menu shows, as read from the query: Chargen and Ämter
 * or one of them, and any assignment or Chargen that are or are not
 * discharged; custom for a filter the menu cannot show.
 */
export type ChargenFilter = {
  readonly type: "both" | "charge" | "office" | "custom";
  readonly discharged: "any" | "yes" | "no" | "custom";
};

/** What the table of Chargen und Ämter shows. */
export type ChargenState = {
  readonly search: SearchFieldState;
  readonly filter: ChargenFilter;
  readonly sort: {
    readonly column: ChargenColumn;
    readonly direction: "ascending" | "descending";
  };
  readonly table: ChargenTableState;
};

type Props = {
  state: ChargenState;
  onQueryChange: (query: string) => void;
  /** The kinds the menu chose; it writes the query. */
  onTypeChange: (types: readonly ("charge" | "office")[]) => void;
  /** The answers the menu chose; it writes the query. */
  onDischargedChange: (answers: readonly ("yes" | "no")[]) => void;
  onFilterReset: () => void;
  /** Sorts by the column with this id, as a column header chose it. */
  onSortChange: (column: string, ascending: boolean) => void;
  onLoadMore: () => void;
  /** Opens what a row leads to; without it, rows lead nowhere. */
  onRowAction?: (rowId: string) => void;
};

/** The ids of the columns and the filter menu's sections and options. */
const SEMESTER: ChargenColumn = "semester";
const POSITION: ChargenColumn = "position";
const MEMBER: ChargenColumn = "member";
const DISCHARGED = "discharged";
const TYPE = "type";

/**
 * Every Charge and Amt ever held, newest semester first (PRD 011): a
 * search field with a filter menu of type and Dechargierung, and a table
 * sortable by semester, position, and member, loaded page by page. A
 * row opens its member.
 */
export function ChargenView(props: Props): ReactElement {
  const messages = useMessages(semestersMessages);
  return (
    <TemplateCollection
      header={
        <OrgPageHeader
          title={messages.chargen.title}
          description={messages.chargen.description}
        />
      }
      toolbar={
        <>
          <MolQueryField
            label={messages.chargen.search}
            placeholder={messages.chargen.searchExample}
            query={props.state.search.query}
            onQueryChange={props.onQueryChange}
            marks={props.state.search.marks}
            hint={searchHint(props.state.search, messages)}
          />
          {filterMenu(props, messages)}
        </>
      }
      content={table(props, messages)}
      footer={footer(props, messages)}
    />
  );
}

function table(props: Props, messages: Messages): ReactNode {
  const state = props.state.table;
  const columns = [
    { id: SEMESTER, label: messages.chargen.semester, isSortable: true },
    { id: POSITION, label: messages.chargen.position, isSortable: true },
    { id: MEMBER, label: messages.chargen.member, isSortable: true },
    { id: DISCHARGED, label: messages.chargen.discharged },
  ];
  const onSortChange = (sort: TableSort): void =>
    props.onSortChange(sort.column, sort.direction === "ascending");
  const shared = {
    label: messages.chargen.table,
    loadingLabel: messages.common.loading,
    columns,
    sort: props.state.sort,
    onSortChange,
  };
  const emptyTable = (title: string, message: string): ReactElement => (
    <OrgDataTable
      {...shared}
      state="empty"
      rows={[]}
      empty={
        <OrgEmptyState glyph={glyphs.info} title={title} message={message} />
      }
    />
  );
  switch (state.kind) {
    case "loading":
      return (
        <OrgDataTable {...shared} state="loading" rows={[]} empty={null} />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "empty":
      return emptyTable(
        messages.chargen.emptyTitle,
        messages.chargen.emptyMessage,
      );
    case "nothing-found":
      return emptyTable(
        messages.chargen.nothingFound,
        messages.chargen.nothingFoundMessage,
      );
    case "invalid":
      return emptyTable(
        messages.common.queryInvalid,
        messages.chargen.invalidMessage,
      );
    case "loaded":
      return (
        <>
          {guessNotice(state.guesses, messages)}
          <OrgDataTable
            {...shared}
            state="loaded"
            rows={state.rows.map((row) => ({
              id: row.id,
              cells: [
                <AtomHighlightedText
                  key={row.id}
                  text={row.semester.name}
                  highlights={row.semester.highlights}
                  look={row.look}
                />,
                positionCell(row, messages),
                memberCell(row, messages),
                dischargedText(row, messages),
              ],
            }))}
            onRowAction={props.onRowAction}
            empty={null}
          />
        </>
      );
  }
}

function positionCell(row: ChargenRow, messages: Messages): ReactElement {
  const name = (
    <AtomHighlightedText
      text={row.position.name}
      highlights={row.position.highlights}
      look={row.look}
    />
  );
  const abbreviation = row.position.abbreviation;
  switch (abbreviation.kind) {
    case "none":
      return <Fragment key={row.id}>{name}</Fragment>;
    case "abbreviation":
      return (
        <Fragment key={row.id}>
          {name}
          {messages.chargen.abbreviationSuffix(abbreviation.text)}
        </Fragment>
      );
  }
}

function memberCell(row: ChargenRow, messages: Messages): ReactNode {
  switch (row.member.kind) {
    case "unknown":
      return messages.chargen.unknown;
    case "known":
      return (
        <AtomHighlightedText
          key={row.id}
          text={row.member.name}
          highlights={row.member.highlights}
          look={row.look}
        />
      );
  }
}

function dischargedText(row: ChargenRow, messages: Messages): string {
  switch (row.discharged) {
    case "office":
      return messages.chargen.office;
    case "yes":
      return messages.chargen.yes;
    case "no":
      return messages.chargen.no;
  }
}

function footer(props: Props, messages: Messages): ReactNode {
  const state = props.state.table;
  switch (state.kind) {
    case "loading":
    case "failed":
    case "empty":
    case "nothing-found":
    case "invalid":
      return undefined;
    case "loaded":
      return (
        <>
          <AtomText
            text={messages.chargen.shown(state.rows.length, state.total)}
            font="body-small"
            color="muted"
            element="p"
          />
          {moreControls(state.more, messages, props.onLoadMore)}
        </>
      );
  }
}

function filterMenu(props: Props, messages: Messages): ReactElement {
  return (
    <OrgFilterMenu
      label={messages.common.filter}
      only={messages.common.onlyFilter}
      selectAll={messages.common.selectAll}
      sections={filterSections(props, messages)}
      reset={{
        label: messages.common.resetFilter,
        onReset: props.onFilterReset,
      }}
    />
  );
}

function filterSections(
  props: Props,
  messages: Messages,
): readonly FilterMenuSection[] {
  const filter = props.state.filter;
  const types = ["charge", "office"] as const;
  const answers = ["yes", "no"] as const;
  return [
    {
      kind: "multi",
      id: TYPE,
      title: messages.chargen.kind,
      selectedIds: selectedTypes(filter.type),
      defaultIds: types,
      options: [
        ...types.map((type) => ({
          id: type,
          label: typeLabel(type, messages),
        })),
        ...customOption(filter.type, messages),
      ],
      // Custom stands for the query; choosing a kind replaces it.
      onChange: (ids) =>
        props.onTypeChange(types.filter((type) => ids.includes(type))),
    },
    {
      kind: "multi",
      id: DISCHARGED,
      title: messages.chargen.discharged,
      selectedIds: selectedAnswers(filter.discharged),
      defaultIds: answers,
      options: [
        ...answers.map((answer) => ({
          id: answer,
          label: answerLabel(answer, messages),
        })),
        ...customOption(filter.discharged, messages),
      ],
      onChange: (ids) =>
        props.onDischargedChange(
          answers.filter((answer) => ids.includes(answer)),
        ),
    },
  ];
}

function selectedTypes(type: ChargenFilter["type"]): readonly string[] {
  switch (type) {
    case "both":
      return ["charge", "office"];
    case "charge":
    case "office":
    case "custom":
      return [type];
  }
}

function selectedAnswers(
  discharged: ChargenFilter["discharged"],
): readonly string[] {
  switch (discharged) {
    case "any":
      return ["yes", "no"];
    case "yes":
    case "no":
    case "custom":
      return [discharged];
  }
}

function typeLabel(type: "charge" | "office", messages: Messages): string {
  switch (type) {
    case "charge":
      return messages.chargen.charges;
    case "office":
      return messages.chargen.offices;
  }
}

function answerLabel(answer: "yes" | "no", messages: Messages): string {
  switch (answer) {
    case "yes":
      return messages.chargen.dischargedOnly;
    case "no":
      return messages.chargen.notDischargedOnly;
  }
}
