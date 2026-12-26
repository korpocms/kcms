import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import type { BreadcrumbsItem } from "../../../../design-system/atoms/breadcrumbs/atom-breadcrumbs.tsx";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { FilterMenuSection } from "../../../../design-system/organisms/filter-menu/org-filter-menu.tsx";
import type { HighlightRange } from "../../../../design-system/atoms/highlighted-text/atom-highlighted-text.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import {
  AtomMenu,
  type MenuAction,
} from "../../../../design-system/atoms/menu/atom-menu.tsx";
import { AtomModal } from "../../../../design-system/atoms/modal/atom-modal.tsx";
import type { QueryMark } from "../../../../design-system/atoms/query-input/atom-query-input.tsx";
import type {
  TableColumn,
  TableRow,
} from "../../../../design-system/atoms/table/atom-table.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomUploadButton } from "../../../../design-system/atoms/upload-button/atom-upload-button.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import type { IconGlyph } from "../../../../design-system/icons/icon-glyph.ts";
import {
  type UploadAreaUpload,
  MolUploadArea,
} from "../../../../design-system/molecules/upload-area/mol-upload-area.tsx";
import type { UploadAreaUploadState } from "../../../../design-system/molecules/upload-area/state/upload-area-state.ts";
import { MolCheckboxField } from "../../../../design-system/molecules/checkbox-field/mol-checkbox-field.tsx";
import { MolIconLabel } from "../../../../design-system/molecules/icon-label/mol-icon-label.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgDataTable } from "../../../../design-system/organisms/data-table/org-data-table.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgListToolbar } from "../../../../design-system/organisms/list-toolbar/org-list-toolbar.tsx";
import type {
  SearchFilterFilter,
  SearchFilterResult,
} from "../../../../design-system/organisms/search-filter/org-search-filter.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { filesMessages } from "../messages/files-messages";
import { BYTES_PER_MEGABYTE, fileSize, round } from "./file-size";
import {
  DirectoryInfoPanel,
  type DirectoryInfoProps,
} from "./directory-info-panel";
import {
  ChangeDialog,
  type ChangesProps,
  SelectionBar,
  SelectionToggle,
} from "./entry-changes";

/**
 * A directory or a file of the list. updatedAt is a UTC timestamp; a file
 * is viewable when the browser shows it itself.
 */
export type FileRowItem =
  | {
      readonly kind: "directory";
      readonly id: string;
      readonly name: string;
      readonly updatedAt: string;
      readonly updatedBy: string;
    }
  | {
      readonly kind: "file";
      readonly id: string;
      readonly name: string;
      readonly updatedAt: string;
      readonly updatedBy: string;
      readonly size: number;
      readonly isViewable: boolean;
    };

/** The fields the Dateiablage sorts by, as sort: names them. */
export type FileSortField =
  | "name"
  | "changed"
  | "changed-by"
  | "by"
  | "size"
  | "uploaded";

/** What the sort menu shows for a query; custom for a sort it lacks. */
export type FileSortChoice = FileSortField | "custom";

/** The formats the format menu offers: the groups of format: and PDF. */
export type FileFormat =
  | "image"
  | "document"
  | "spreadsheet"
  | "presentation"
  | "pdf"
  | "audio"
  | "video"
  | "archive";

/**
 * The format section of the filter, without its title: the formats by
 * ID, which the view names, and, for a format filter the menu cannot
 * show, such as -format:pdf or format:docx, one option with its text.
 * It reads and writes the query (ADR 049).
 */
export type FormatSection = Omit<
  Extract<FilterMenuSection, { kind: "multi" }>,
  "title"
>;

/**
 * What the search suggests: the keyword format: to type, or a format by
 * ID to filter by as a tag.
 */
export type FileSuggestion = {
  readonly id: string;
  readonly label: string;
  readonly onSelect: () => void;
  readonly about:
    | { readonly kind: "keyword" }
    | { readonly kind: "format"; readonly id: string };
};

/**
 * A directory or a file a search found, with the parts of its name that
 * matched (a guess when the name only resembles the words), the folders
 * it lies in (none for an Ablage), and whether it lies in a folder that
 * can be opened.
 */
export type FoundRowItem = FileRowItem & {
  readonly highlights: readonly HighlightRange[];
  readonly isGuess: boolean;
  readonly location: string | undefined;
  readonly hasFolder: boolean;
};

/** Whether no result or some results are only guesses. */
export type Guesses = "none" | "some";

/** Whether more results can be loaded, are loading, or failed to. */
export type MoreResults = "none" | "available" | "loading" | "failed";

/**
 * What a search shows instead of the folder's list: nothing while the
 * query does not search, else the results of the query once typing has
 * paused, nothing found, or invalid while the query has problems.
 */
export type FilesSearchResults =
  | { readonly kind: "none" }
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "invalid" }
  | { readonly kind: "nothing-found" }
  | {
      readonly kind: "loaded";
      readonly rows: readonly FoundRowItem[];
      /** Whether some rows are guesses, which a notice above them says. */
      readonly guesses: Guesses;
      readonly more: MoreResults;
    };

/**
 * The search field above the list: the query as typed, its marks, the
 * open folder the search is limited to, shown as a chip, and the general hint with the address of the same query in the
 * global search, for a part the view does not allow or a problem.
 */
export type FilesSearchField = {
  readonly query: string;
  readonly marks: readonly QueryMark[];
  readonly folder:
    | { readonly kind: "none" }
    | { readonly kind: "open"; readonly name: string };
  readonly hint:
    | { readonly kind: "none" }
    | { readonly kind: "outside-view"; readonly href: string }
    | { readonly kind: "invalid"; readonly href: string };
};

/**
 * What the filter menu shows, as read from the query: the format
 * section, the sort, custom also for one it does not offer, and the
 * sort fields it offers.
 */
export type FilesFilter = {
  readonly sections: readonly FormatSection[];
  readonly sort: FileSortChoice;
  readonly sorts: readonly FileSortField[];
};

/**
 * A directory on the path to the listed one, with the address of its list.
 */
export type FileCrumbItem = {
  readonly name: string;
  readonly href: string;
};

/**
 * The column the list is sorted by, and in which direction. Directories
 * always come before files.
 */
export type FilesSort = {
  readonly column: "name" | "updatedAt" | "updatedBy" | "size";
  readonly direction: "ascending" | "descending";
};

/**
 * Why an upload failed: a name the directory has already, a refusal of
 * the API, such as a backup that refuses replacing, larger than
 * uploadLimit, cancelled at a name conflict, or another error.
 */
export type UploadProblem =
  | "nameTaken"
  | "tooLarge"
  | "invalidName"
  | "noSpace"
  | "gone"
  | "maintenance"
  | "backup"
  | "cancelled"
  | "failed";

/**
 * What the user decided about a file whose name the directory has
 * already: replace the existing file, keep both, or not upload it.
 */
export type ConflictDecision = "replace" | "keepBoth" | "cancel";

/**
 * A file the user chose to upload, and how its upload stands.
 */
export type UploadItem = {
  readonly id: string;
  readonly name: string;
  readonly status:
    | { readonly kind: "sending"; readonly fraction: number }
    | { readonly kind: "done" }
    | { readonly kind: "failed"; readonly problem: UploadProblem };
};

/**
 * What is wrong with the name of a new directory or Ablage, or why it
 * could not be created.
 */
export type NameProblem =
  | "none"
  | "missing"
  | "taken"
  | "invalid"
  | "gone"
  | "maintenance"
  | "failed";

/**
 * What the Dateiablage shows: the Ablagen the user may read, at the top,
 * or a directory with its ID, path, and parent's name (null for an Ablage), whether the user may write in it, the
 * largest file the host accepts, and the uploads into it. home is the
 * address of the top, href that of the directory; list says whether there
 * are rows.
 */
export type FilesState = {
  readonly home: string;
  readonly page:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | {
        readonly kind: "roots";
        readonly list: "empty" | "loaded";
        readonly rows: readonly FileRowItem[];
        readonly create: "allowed" | "denied";
      }
    | {
        readonly kind: "directory";
        readonly id: string;
        readonly name: string;
        readonly href: string;
        readonly path: readonly FileCrumbItem[];
        readonly parent: string | null;
        readonly access: "write" | "read";
        readonly uploadLimit: number;
        readonly list: "empty" | "loaded";
        readonly rows: readonly FileRowItem[];
        readonly uploads: readonly UploadItem[];
      };
  /** The order of the table, undefined for one without a column. */
  readonly sort: FilesSort | undefined;
  readonly search: FilesSearchField;
  readonly suggestions: readonly FileSuggestion[];
  readonly results: FilesSearchResults;
  readonly filter: FilesFilter;
  readonly dialog:
    | { readonly kind: "none" }
    | {
        readonly kind: "createRoot" | "createDirectory";
        readonly name: string;
        readonly problem: NameProblem;
      };
  /**
   * A name conflict of an upload to decide: the file's name, whether the
   * existing entry is a file, which may be replaced, or a directory,
   * which may not, and whether the decision may apply to the other files
   * of the same upload, and does.
   */
  readonly conflict:
    | { readonly kind: "none" }
    | {
        readonly kind: "asking";
        readonly name: string;
        readonly existing: "file" | "directory";
        readonly applyToAll: "unavailable" | "off" | "on";
      };
  readonly busy: ButtonState;
};

/**
 * The directory whose side panel "Ordnerinfo" opens: its name, and the
 * name of its parent, or null for an Ablage.
 */
export type DirectoryInfoTarget = {
  readonly id: string;
  readonly name: string;
  readonly parent: string | null;
};

/**
 * The side panel "Ordnerinfo", closed or open on a directory.
 */
export type InfoPanel =
  | { readonly kind: "closed" }
  | { readonly kind: "open"; readonly panel: DirectoryInfoProps };

type Messages = (typeof filesMessages)["de-DE"];

type Props = {
  state: FilesState;
  onSortChange: (sort: FilesSort) => void;
  onQueryChange: (query: string) => void;
  /** The user is done typing, so a filter typed last becomes a tag. */
  onQueryCommit: () => void;
  onRemoveFolder: () => void;
  onSortChoice: (field: FileSortField) => void;
  onFilterReset: () => void;
  onLoadMore: () => void;
  onShowInFolder: (id: string) => void;
  onOpenDirectory: (id: string) => void;
  onViewFile: (id: string) => void;
  onDownloadFile: (id: string) => void;
  info: InfoPanel;
  onShowInfo: (target: DirectoryInfoTarget) => void;
  changes: ChangesProps;
  onUpload: (files: readonly File[]) => void;
  onReplaceFile: (id: string) => void;
  onConflictDecision: (decision: ConflictDecision) => void;
  onApplyToAllChange: (applyToAll: boolean) => void;
  onCreate: () => void;
  onNameChange: (name: string) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/** The keys of a row's cells, one per column. */
const CELLS = {
  name: "name",
  updatedAt: "updatedAt",
  updatedBy: "updatedBy",
  size: "size",
  actions: "actions",
} as const;

/**
 * The Dateiablage: the Ablagen the user may read, or the directories and
 * files of one, with uploads by button or by dropping files on the list,
 * the question what to do with a name the directory has already, the
 * dialog that creates a directory, and, for writers, the selection of
 * rows and renaming, moving, and deleting.
 */
export function FilesView(props: Props): ReactElement {
  const messages = useMessages(filesMessages);
  const format = useFormat();
  const page = props.state.page;
  switch (page.kind) {
    case "loading":
      return (
        <TemplateCollection
          header={<OrgPageHeader title={messages.title} />}
          content={
            <OrgDataTable
              label={messages.title}
              columns={columns(messages)}
              rows={[]}
              state="loading"
              loadingLabel={messages.loading}
              empty={null}
            />
          }
        />
      );
    case "failed":
      return (
        <TemplateCollection
          header={<OrgPageHeader title={messages.title} />}
          content={<MolNotice tone="danger" text={messages.loadFailed} />}
        />
      );
    case "roots":
      return (
        <TemplateCollection
          header={
            <OrgPageHeader
              title={messages.title}
              primaryAction={rootAction(page.create, props, messages)}
            />
          }
          listToolbar={searchBar(props, messages)}
          content={
            <>
              {whileListing(
                props.state.results,
                () =>
                  table(
                    messages.title,
                    null,
                    page.list,
                    page.rows,
                    rootsEmpty(page.create, props, messages),
                    "read",
                    props,
                    messages,
                    format,
                  ),
                (found) => results(found, props, messages, format),
              )}
              {dialog(props, messages)}
              {infoPanel(props.info)}
            </>
          }
        />
      );
    case "directory": {
      const limit = megabytes(page.uploadLimit, format);
      return (
        <TemplateCollection
          header={
            <OrgPageHeader
              title={page.name}
              breadcrumbs={{
                label: messages.path,
                items: crumbs(props.state.home, page, messages),
              }}
              controls={
                <>
                  <AtomButton
                    label={messages.info}
                    appearance="secondary"
                    onPress={() =>
                      props.onShowInfo({
                        id: page.id,
                        name: page.name,
                        parent: page.parent,
                      })
                    }
                  />
                  {whileListing(
                    props.state.results,
                    () => writeControls(page, props, messages),
                    () => null,
                  )}
                </>
              }
            />
          }
          listToolbar={searchBar(props, messages)}
          actionBar={whileListing(
            props.state.results,
            () => selectionBar(page.access, props.changes),
            () => undefined,
          )}
          content={
            <>
              {whileListing<ReactNode>(
                props.state.results,
                () => (
                  <MolUploadArea
                    uploadLabel={messages.upload.button}
                    prompt={messages.upload.prompt}
                    dropPrompt={messages.upload.dropPrompt}
                    hint={messages.upload.limit(limit)}
                    disabledHint={messages.directory.readOnly}
                    uploadsLabel={messages.upload.list}
                    state={dropZoneState(page.access)}
                    isButtonElsewhere
                    onAdd={props.onUpload}
                    uploads={page.uploads.map((upload) =>
                      uploadEntry(upload, limit, messages),
                    )}
                  >
                    {table(
                      messages.contents(page.name),
                      page.name,
                      page.list,
                      page.rows,
                      directoryEmpty(page.access, messages),
                      page.access,
                      props,
                      messages,
                      format,
                    )}
                  </MolUploadArea>
                ),
                (found) => results(found, props, messages, format),
              )}
              {dialog(props, messages)}
              {conflictDialog(props, messages)}
              <ChangeDialog {...props.changes} />
              {infoPanel(props.info)}
            </>
          }
        />
      );
    }
  }
}

function columns(messages: Messages): readonly TableColumn[] {
  return [
    { id: "name", label: messages.columns.name, isSortable: true },
    { id: "updatedAt", label: messages.columns.updatedAt, isSortable: true },
    { id: "updatedBy", label: messages.columns.updatedBy, isSortable: true },
    {
      id: "size",
      label: messages.columns.size,
      align: "end",
      isSortable: true,
    },
    { id: "actions", label: messages.columns.actions, align: "end" },
  ];
}

function table(
  label: string,
  parent: string | null,
  list: "empty" | "loaded",
  rows: readonly FileRowItem[],
  empty: ReactNode,
  access: "write" | "read",
  props: Props,
  messages: Messages,
  format: Format,
): ReactElement {
  return (
    <OrgDataTable
      label={label}
      columns={columns(messages)}
      rows={rows.map((row) =>
        tableRow(row, parent, access, props, messages, format),
      )}
      state={list}
      loadingLabel={messages.loading}
      empty={empty}
      sort={props.state.sort}
      onSortChange={(sort) =>
        props.onSortChange({
          column: sortColumn(sort.column),
          direction: sort.direction,
        })
      }
      {...selection(access, rows, props)}
    />
  );
}

/**
 * The search with the open folder as a chip and a format as a tag, its
 * suggestions, the filter menu whose format and sort write the query,
 * and the result while nothing was found.
 */
function searchBar(props: Props, messages: Messages): ReactElement {
  const search = props.state.search;
  return (
    <OrgListToolbar
      search={{
        label: messages.fileSearch.label,
        shortcutLabels: messages.search.shortcut,
        placeholder: messages.fileSearch.example,
        query: search.query,
        onQueryChange: props.onQueryChange,
        onCommit: props.onQueryCommit,
        marks: search.marks,
        fixedChip: fixedChip(search.folder, props, messages),
        hint: searchHint(search, messages),
        suggestions: {
          label: messages.search.suggestions,
          items: props.state.suggestions.map((suggestion) => ({
            id: suggestion.id,
            label: suggestionLabel(suggestion, messages),
            detail: messages.filter.format,
            onSelect: suggestion.onSelect,
          })),
        },
      }}
      filter={filterMenu(props, messages)}
      result={result(props.state.results, messages)}
    />
  );
}

/** What the bar says about the results: only that nothing was found. */
function result(
  found: FilesSearchResults,
  messages: Messages,
): SearchFilterResult | undefined {
  switch (found.kind) {
    case "none":
    case "loading":
    case "failed":
    case "invalid":
    case "loaded":
      return undefined;
    case "nothing-found":
      return { text: messages.fileSearch.nothingFound, isEmpty: true };
  }
}

/**
 * What a search shows in place of the list: the list while the query
 * does not search, else the results.
 */
function whileListing<Shown>(
  found: FilesSearchResults,
  listing: () => Shown,
  searching: (found: Exclude<FilesSearchResults, { kind: "none" }>) => Shown,
): Shown {
  switch (found.kind) {
    case "none":
      return listing();
    case "loading":
    case "failed":
    case "invalid":
    case "nothing-found":
    case "loaded":
      return searching(found);
  }
}

/** The open folder the search is limited to, as a removable chip. */
function fixedChip(
  folder: FilesSearchField["folder"],
  props: Props,
  messages: Messages,
): { label: string; removeLabel: string; onRemove: () => void } | undefined {
  switch (folder.kind) {
    case "none":
      return undefined;
    case "open":
      return {
        label: folder.name,
        removeLabel: messages.fileSearch.removeFolder(folder.name),
        onRemove: props.onRemoveFolder,
      };
  }
}

function searchHint(
  search: FilesSearchField,
  messages: Messages,
): { text: string; href: string } | undefined {
  switch (search.hint.kind) {
    case "none":
      return undefined;
    case "outside-view":
      return {
        text: messages.fileSearch.outsideViewHint,
        href: search.hint.href,
      };
    case "invalid":
      return { text: messages.fileSearch.invalidHint, href: search.hint.href };
  }
}

const CUSTOM = "custom";

type MenuOption = Extract<
  FilterMenuSection,
  { kind: "single" }
>["options"][number];

function filterMenu(props: Props, messages: Messages): SearchFilterFilter {
  const filter = props.state.filter;
  return {
    ...messages.search.filter,
    sections: [
      ...filter.sections.map((section) => ({
        ...section,
        title: messages.filter.format,
        options: section.options.map((option) => ({
          ...option,
          label: formatLabel(option.id, option.label, messages),
        })),
      })),
      {
        kind: "single",
        id: "sort",
        title: messages.filter.sort,
        selectedId: filter.sort,
        defaultId: "name",
        options: [
          ...filter.sorts.map((field) => ({
            id: field,
            label: messages.filter.sorts[field],
            onSelect: () => props.onSortChoice(field),
          })),
          ...customSortOption(filter.sort, messages),
        ],
      },
    ],
    reset: { label: messages.search.reset, onReset: props.onFilterReset },
  };
}

function suggestionLabel(
  suggestion: FileSuggestion,
  messages: Messages,
): string {
  const about = suggestion.about;
  switch (about.kind) {
    case "keyword":
      return suggestion.label;
    case "format":
      return formatLabel(about.id, suggestion.label, messages);
  }
}

/**
 * The name of a format by ID, or the given label for any other option,
 * such as a format filter the menu cannot show.
 */
function formatLabel(id: string, label: string, messages: Messages): string {
  switch (id) {
    case "image":
    case "document":
    case "spreadsheet":
    case "presentation":
    case "pdf":
    case "audio":
    case "video":
    case "archive":
      return messages.filter.formats[id];
  }
  return label;
}

/**
 * The option the sort menu shows while the query holds a sort it cannot
 * show, such as sort:name-ab; choosing it changes nothing.
 */
function customSortOption(
  sort: FileSortChoice,
  messages: Messages,
): readonly MenuOption[] {
  switch (sort) {
    case "custom":
      return [{ id: CUSTOM, label: messages.filter.custom, onSelect: noop }];
    case "name":
    case "changed":
    case "changed-by":
    case "by":
    case "size":
    case "uploaded":
      return [];
  }
}

function noop(): void {}

/**
 * The results of a search instead of the folder's list: a table like
 * the list, with the matched parts of each name and where it lies, and
 * "Weitere laden" while more match.
 */
function results(
  found: Exclude<FilesSearchResults, { kind: "none" }>,
  props: Props,
  messages: Messages,
  format: Format,
): ReactNode {
  const resultTable = (
    state: "loading" | "empty" | "loaded",
    rows: readonly FoundRowItem[],
    empty: string,
  ): ReactElement => (
    <OrgDataTable
      label={messages.fileSearch.results}
      columns={columns(messages)}
      rows={rows.map((row) => foundRow(row, props, messages, format))}
      state={state}
      loadingLabel={messages.loading}
      empty={<AtomText text={empty} font="body" color="muted" />}
      sort={props.state.sort}
      onSortChange={(sort) =>
        props.onSortChange({
          column: sortColumn(sort.column),
          direction: sort.direction,
        })
      }
      onRowAction={(id) => rowAction(rows, id, props)}
    />
  );
  switch (found.kind) {
    case "loading":
      return resultTable("loading", [], messages.fileSearch.nothingFound);
    case "failed":
      return <MolNotice tone="danger" text={messages.fileSearch.failed} />;
    case "invalid":
      return resultTable("empty", [], messages.fileSearch.queryInvalid);
    case "nothing-found":
      // The search bar says so and offers the filter's reset.
      return null;
    case "loaded":
      return (
        <>
          {guessNotice(found.guesses, messages)}
          {resultTable("loaded", found.rows, messages.fileSearch.nothingFound)}
          {moreControls(found.more, messages, props.onLoadMore)}
        </>
      );
  }
}

/** The notice above results of which some are only guesses. */
function guessNotice(guesses: Guesses, messages: Messages): ReactNode {
  switch (guesses) {
    case "none":
      return null;
    case "some":
      return <MolNotice tone="info" text={messages.fileSearch.guessed} />;
  }
}

function foundRow(
  row: FoundRowItem,
  props: Props,
  messages: Messages,
  format: Format,
): TableRow {
  const [, ...cells] = tableRow(
    row,
    null,
    "read",
    props,
    messages,
    format,
  ).cells;
  return {
    id: row.id,
    cells: [
      <MolIconLabel
        key={CELLS.name}
        glyph={glyph(row)}
        label={row.name}
        iconLabel={kindLabel(row, messages)}
        highlights={row.highlights}
        isGuess={row.isGuess}
        detail={row.location}
      />,
      ...cells.slice(0, -1),
      <AtomMenu
        key={CELLS.actions}
        label={messages.rowActions(row.name)}
        groups={[
          foundActions(row, props, messages),
          ...folderActions(row, props, messages),
        ]}
      />,
    ],
  };
}

/** "Im Ordner zeigen" for a result that lies in a folder. */
function folderActions(
  row: FoundRowItem,
  props: Props,
  messages: Messages,
): readonly (readonly MenuAction[])[] {
  switch (row.hasFolder) {
    case true:
      return [
        [
          {
            id: "showInFolder",
            label: messages.fileSearch.showInFolder,
            onAction: () => props.onShowInFolder(row.id),
          },
        ],
      ];
    case false:
      return [];
  }
}

/**
 * Opening a found directory or file, as in the list; a found directory
 * has no "Ordnerinfo", which names the parent the list knows.
 */
function foundActions(
  row: FoundRowItem,
  props: Props,
  messages: Messages,
): readonly MenuAction[] {
  return menuActions(row, null, props, messages).filter(
    (action) => action.id !== "info",
  );
}

function moreControls(
  more: MoreResults,
  messages: Messages,
  onLoadMore: () => void,
): ReactElement | undefined {
  const button = (state: ButtonState): ReactElement => (
    <AtomButton
      label={messages.fileSearch.loadMore}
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
          <MolNotice tone="danger" text={messages.fileSearch.loadMoreFailed} />
          {button("enabled")}
        </>
      );
  }
}

function sortColumn(column: string): FilesSort["column"] {
  switch (column) {
    case "updatedAt":
      return "updatedAt";
    case "updatedBy":
      return "updatedBy";
    case "size":
      return "size";
  }
  return "name";
}

function tableRow(
  row: FileRowItem,
  parent: string | null,
  access: "write" | "read",
  props: Props,
  messages: Messages,
  format: Format,
): TableRow {
  return {
    id: row.id,
    cells: [
      <MolIconLabel
        key={CELLS.name}
        glyph={glyph(row)}
        label={row.name}
        iconLabel={kindLabel(row, messages)}
      />,
      <AtomText
        key={CELLS.updatedAt}
        text={format.dateTime(new Date(row.updatedAt), "short")}
        font="body"
        color="muted"
      />,
      <AtomText
        key={CELLS.updatedBy}
        text={row.updatedBy}
        font="body"
        color="muted"
      />,
      <AtomText
        key={CELLS.size}
        text={size(row, messages, format)}
        font="body"
        color="muted"
      />,
      <AtomMenu
        key={CELLS.actions}
        label={messages.rowActions(row.name)}
        groups={[
          menuActions(row, parent, props, messages),
          ...writeActions(row, access, props, messages),
        ]}
      />,
    ],
  };
}

function glyph(row: FileRowItem): IconGlyph {
  switch (row.kind) {
    case "directory":
      return glyphs.folder;
    case "file":
      return glyphs.document;
  }
}

function kindLabel(row: FileRowItem, messages: Messages): string {
  switch (row.kind) {
    case "directory":
      return messages.folder;
    case "file":
      return messages.file;
  }
}

function menuActions(
  row: FileRowItem,
  parent: string | null,
  props: Props,
  messages: Messages,
): readonly MenuAction[] {
  const download: MenuAction = {
    id: "download",
    label: messages.download,
    onAction: () => props.onDownloadFile(row.id),
  };
  switch (row.kind) {
    case "directory":
      return [
        {
          id: "open",
          label: messages.open,
          onAction: () => props.onOpenDirectory(row.id),
        },
        {
          id: "info",
          label: messages.info,
          onAction: () =>
            props.onShowInfo({ id: row.id, name: row.name, parent }),
        },
      ];
    case "file":
      switch (row.isViewable) {
        case true:
          return [
            {
              id: "view",
              label: messages.openInBrowser,
              onAction: () => props.onViewFile(row.id),
            },
            download,
          ];
        case false:
          return [download];
      }
  }
}

/**
 * The changes a writer may make to a row, deleting in a group of its
 * own; none for a reader.
 */
function writeActions(
  row: FileRowItem,
  access: "write" | "read",
  props: Props,
  messages: Messages,
): readonly (readonly MenuAction[])[] {
  switch (access) {
    case "read":
      return [];
    case "write": {
      const rename: MenuAction = {
        id: "rename",
        label: messages.rename,
        onAction: () => props.changes.onRename(row.id),
      };
      const move: MenuAction = {
        id: "move",
        label: messages.move,
        onAction: () => props.changes.onMove([row.id]),
      };
      const remove: readonly MenuAction[] = [
        {
          id: "delete",
          label: messages.delete,
          appearance: "danger",
          onAction: () => props.changes.onDelete([row.id]),
        },
      ];
      switch (row.kind) {
        case "directory":
          return [[rename, move], remove];
        case "file":
          return [
            [
              rename,
              {
                id: "replace",
                label: messages.replace,
                onAction: () => props.onReplaceFile(row.id),
              },
              move,
            ],
            remove,
          ];
      }
    }
  }
}

/**
 * Pressing a row opens it, except in the selection mode of a writer,
 * where it selects or deselects the row instead, to move or delete the
 * selected rows together.
 */
function selection(
  access: "write" | "read",
  rows: readonly FileRowItem[],
  props: Props,
): {
  selection?: "multiple";
  selected?: readonly string[];
  onSelectionChange?: (ids: readonly string[]) => void;
  onRowAction?: (id: string) => void;
} {
  const changes = props.changes;
  const open = { onRowAction: (id: string) => rowAction(rows, id, props) };
  switch (access) {
    case "read":
      return open;
    case "write":
      switch (changes.state.isSelecting) {
        case false:
          return open;
        case true:
          return {
            selection: "multiple",
            selected: changes.state.selected,
            onSelectionChange: changes.onSelectionChange,
          };
      }
  }
}

function selectionBar(
  access: "write" | "read",
  changes: ChangesProps,
): ReactNode {
  switch (access) {
    case "read":
      return undefined;
    case "write":
      switch (changes.state.isSelecting) {
        case false:
          return undefined;
        case true:
          return <SelectionBar {...changes} />;
      }
  }
}

/**
 * For writers: "Auswählen" once the directory has entries, "Neuer
 * Ordner", and "Hochladen".
 */
function writeControls(
  page: Extract<FilesState["page"], { kind: "directory" }>,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (page.access) {
    case "read":
      return null;
    case "write":
      return (
        <>
          {selectionToggle(page.rows.length > 0, props.changes)}
          <AtomButton
            label={messages.directory.create}
            appearance="secondary"
            onPress={props.onCreate}
          />
          <AtomUploadButton
            label={messages.upload.button}
            onSelect={props.onUpload}
            accept="any"
            appearance="primary"
            isMultiple={true}
            state="enabled"
          />
        </>
      );
  }
}

// "Auswählen" is disabled rather than hidden in an empty folder, so it
// shows where selecting starts. "Fertig" stays, also once the last rows
// are deleted or moved away, so the selection mode can always be left.
function selectionToggle(hasRows: boolean, changes: ChangesProps): ReactNode {
  switch (hasRows) {
    case true:
      return <SelectionToggle {...changes} startState="enabled" />;
    case false:
      return <SelectionToggle {...changes} startState="disabled" />;
  }
}

/**
 * Pressing a row opens a directory, shows a file the browser can show,
 * and downloads every other file.
 */
function rowAction(
  rows: readonly FileRowItem[],
  id: string,
  props: Props,
): void {
  for (const row of rows.filter((candidate) => candidate.id === id)) {
    switch (row.kind) {
      case "directory":
        props.onOpenDirectory(row.id);
        break;
      case "file":
        switch (row.isViewable) {
          case true:
            props.onViewFile(row.id);
            break;
          case false:
            props.onDownloadFile(row.id);
            break;
        }
        break;
    }
  }
}

/**
 * The size in bytes, KB, MB, or GB, with one decimal above a megabyte;
 * a directory has none.
 */
function size(row: FileRowItem, messages: Messages, format: Format): string {
  switch (row.kind) {
    case "directory":
      return messages.noSize;
    case "file":
      return fileSize(row.size, messages, format);
  }
}

function megabytes(bytes: number, format: Format): string {
  return format.number(round(bytes / BYTES_PER_MEGABYTE, 0));
}

function crumbs(
  home: string,
  page: Extract<FilesState["page"], { kind: "directory" }>,
  messages: Messages,
): readonly BreadcrumbsItem[] {
  return [
    { label: messages.title, href: home },
    ...page.path.map((crumb) => ({ label: crumb.name, href: crumb.href })),
    { label: page.name, href: page.href },
  ];
}

function rootAction(
  create: "allowed" | "denied",
  props: Props,
  messages: Messages,
): { label: string; onPress: () => void } | undefined {
  switch (create) {
    case "allowed":
      return { label: messages.roots.create, onPress: props.onCreate };
    case "denied":
      return undefined;
  }
}

function rootsEmpty(
  create: "allowed" | "denied",
  props: Props,
  messages: Messages,
): ReactElement {
  return (
    <OrgEmptyState
      glyph={glyphs.folder}
      title={messages.roots.emptyTitle}
      message={messages.roots.emptyMessage}
      action={rootAction(create, props, messages)}
    />
  );
}

function directoryEmpty(
  access: "write" | "read",
  messages: Messages,
): ReactElement {
  switch (access) {
    case "write":
      return (
        <OrgEmptyState
          glyph={glyphs.folder}
          title={messages.directory.emptyTitle}
          message={messages.directory.emptyMessage}
        />
      );
    case "read":
      return (
        <OrgEmptyState
          glyph={glyphs.folder}
          title={messages.directory.emptyTitle}
          message={messages.directory.emptyReadOnlyMessage}
        />
      );
  }
}

function dropZoneState(access: "write" | "read"): "enabled" | "disabled" {
  switch (access) {
    case "write":
      return "enabled";
    case "read":
      return "disabled";
  }
}

function uploadEntry(
  upload: UploadItem,
  limit: string,
  messages: Messages,
): UploadAreaUpload {
  return {
    id: upload.id,
    name: upload.name,
    status: uploadStatus(upload.status, limit, messages),
  };
}

function uploadStatus(
  status: UploadItem["status"],
  limit: string,
  messages: Messages,
): UploadAreaUploadState {
  switch (status.kind) {
    case "sending":
      return status;
    case "done":
      return { kind: "done", text: messages.upload.done };
    case "failed":
      return {
        kind: "failed",
        text: uploadProblem(status.problem, limit, messages),
      };
  }
}

function uploadProblem(
  problem: UploadProblem,
  limit: string,
  messages: Messages,
): string {
  switch (problem) {
    case "nameTaken":
      return messages.upload.nameTaken;
    case "tooLarge":
      return messages.upload.tooLarge(limit);
    case "invalidName":
      return messages.upload.invalidName;
    case "noSpace":
      return messages.upload.noSpace;
    case "gone":
      return messages.upload.gone;
    case "maintenance":
      return messages.upload.maintenance;
    case "backup":
      return messages.upload.backup;
    case "cancelled":
      return messages.upload.cancelled;
    case "failed":
      return messages.upload.failed;
  }
}

function infoPanel(info: InfoPanel): ReactNode {
  switch (info.kind) {
    case "closed":
      return null;
    case "open":
      return <DirectoryInfoPanel {...info.panel} />;
  }
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  switch (state.dialog.kind) {
    case "none":
      return null;
    case "createRoot":
      return createDialog(
        messages.roots.createTitle,
        state.dialog,
        props,
        messages,
      );
    case "createDirectory":
      return createDialog(
        messages.directory.createTitle,
        state.dialog,
        props,
        messages,
      );
  }
}

/**
 * Asks what to do with a file whose name the directory has already.
 * Replace is offered only over a file; the checkbox applies the answer to
 * the other files of the same upload.
 */
function conflictDialog(props: Props, messages: Messages): ReactNode {
  const conflict = props.state.conflict;
  switch (conflict.kind) {
    case "none":
      return null;
    case "asking":
      return (
        <AtomModal
          isOpen={true}
          title={messages.conflict.title(conflict.name)}
          description={conflictDescription(conflict.existing, messages)}
          onClose={() => props.onConflictDecision("cancel")}
          footer={
            <>
              <AtomButton
                label={messages.conflict.cancel}
                appearance="quiet"
                onPress={() => props.onConflictDecision("cancel")}
              />
              <AtomButton
                label={messages.conflict.keepBoth}
                appearance="secondary"
                onPress={() => props.onConflictDecision("keepBoth")}
              />
              {replaceButton(conflict.existing, props, messages)}
            </>
          }
        >
          {applyToAllField(conflict.applyToAll, props, messages)}
        </AtomModal>
      );
  }
}

function conflictDescription(
  existing: "file" | "directory",
  messages: Messages,
): string {
  switch (existing) {
    case "file":
      return messages.conflict.file;
    case "directory":
      return messages.conflict.directory;
  }
}

function replaceButton(
  existing: "file" | "directory",
  props: Props,
  messages: Messages,
): ReactNode {
  switch (existing) {
    case "file":
      return (
        <AtomButton
          label={messages.conflict.replace}
          onPress={() => props.onConflictDecision("replace")}
        />
      );
    case "directory":
      return null;
  }
}

function applyToAllField(
  applyToAll: "unavailable" | "off" | "on",
  props: Props,
  messages: Messages,
): ReactNode {
  switch (applyToAll) {
    case "unavailable":
      return undefined;
    case "off":
    case "on":
      return (
        <MolCheckboxField
          label={messages.conflict.applyToAll}
          isSelected={applyToAll === "on"}
          onChange={props.onApplyToAllChange}
        />
      );
  }
}

function createDialog(
  title: string,
  form: { readonly name: string; readonly problem: NameProblem },
  props: Props,
  messages: Messages,
): ReactElement {
  return (
    <OrgEditDialog
      isOpen={true}
      title={title}
      notice={dialogNotice(form.problem, messages)}
      fields={
        <MolTextField
          label={messages.form.name}
          value={form.name}
          onChange={props.onNameChange}
          autoComplete="off"
          isRequired={true}
          error={nameError(form.problem, messages)}
        />
      }
      submitLabel={messages.form.create}
      cancelLabel={messages.form.cancel}
      submitState={props.state.busy}
      onSubmit={props.onDialogSubmit}
      onClose={props.onDialogClose}
    />
  );
}

function nameError(
  problem: NameProblem,
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "missing":
      return messages.form.nameMissing;
    case "taken":
      return messages.form.nameTaken;
    case "invalid":
      return messages.form.invalidName;
    case "none":
    case "gone":
    case "maintenance":
    case "failed":
      return undefined;
  }
}

function dialogNotice(problem: NameProblem, messages: Messages): ReactNode {
  switch (problem) {
    case "gone":
      return <MolNotice tone="danger" text={messages.form.refused} />;
    case "maintenance":
      return <MolNotice tone="danger" text={messages.form.maintenance} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.form.failed} />;
    case "none":
    case "missing":
    case "taken":
    case "invalid":
      return null;
  }
}
