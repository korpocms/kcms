import {
  type Criteria,
  criteriaFor,
  defaultSort,
  keywordsFor,
  type ParsedQuery,
  type Sort,
  type SortDirection,
  viewScope,
  withKeyword,
  withSort,
} from "../../../../core/search-query/public-api/search-query";
import type {
  FileSearch,
  FileSearchHit,
} from "../../domain/public-api/files-facade";
import type {
  FileFormat,
  FileFormatChoice,
  FileSortChoice,
  FileSortField,
  FilesSort,
  FoundRowItem,
  Guesses,
} from "../views/files-view";

export type { FileFormat, FileSortField };

/** A file search without its page. */
export type FileCriteria = Omit<FileSearch, "offset" | "limit">;

/** The formats of the menu, in its order. */
export const FILE_FORMATS: readonly FileFormat[] = [
  "image",
  "document",
  "spreadsheet",
  "presentation",
  "pdf",
  "audio",
  "video",
  "archive",
];

/** The sort fields of the menu, in its order. */
export const FILE_SORT_FIELDS: readonly FileSortField[] = [
  "name",
  "changed",
  "changed-by",
  "by",
  "size",
  "uploaded",
];

/**
 * The direction of each field without one: names A to Z, dates newest
 * first, sizes biggest first (PRD 011, "Results can be sorted").
 */
const NATURAL: Readonly<Record<FileSortField, SortDirection>> = {
  name: "asc",
  changed: "desc",
  "changed-by": "asc",
  by: "asc",
  size: "desc",
  uploaded: "desc",
};

/** The field of the API for each field of sort:. */
const API_FIELD: Readonly<Record<FileSortField, FileSearch["sort"]["field"]>> =
  {
    name: "name",
    changed: "changed",
    "changed-by": "changedBy",
    by: "by",
    size: "size",
    uploaded: "uploaded",
  };

/** The column of the table each field sorts, where it has one. */
const COLUMN: Readonly<Partial<Record<FileSortField, FilesSort["column"]>>> = {
  name: "name",
  changed: "updatedAt",
  "changed-by": "updatedBy",
  size: "size",
};

const EMPTY_CRITERIA: Criteria = {
  words: [],
  phrases: [],
  excluded: [],
  filters: [],
  dates: [],
};

/**
 * The open folder as a folder: value: the names from the Ablage down to
 * the folder, joined by "/", so the filter names this one folder rather
 * than every folder of its name (PRD 011, "Each view searches only its
 * own kind").
 */
export function folderValueOf(
  path: readonly { readonly name: string }[],
  name: string,
): string {
  return [...path.map((crumb) => crumb.name), name].join("/");
}

/**
 * Whether the query searches, rather than lists the open folder: it
 * holds anything besides sort:, which only orders the list. An empty
 * query lists the folder as before (ADR 043).
 */
export function isFileSearch(query: ParsedQuery): boolean {
  return query.tokens.some(
    (token) => token.type !== "keyword" || token.keyword !== "sort",
  );
}

/**
 * Whether a typed folder: replaces the open folder, so the field no
 * longer shows it as a chip. A negated -ordner: only narrows it.
 */
export function replacesFolder(query: ParsedQuery): boolean {
  return query.tokens.some(
    (token) =>
      token.type === "keyword" && token.keyword === "folder" && !token.negated,
  );
}

/**
 * The request of v1/files.search for a query of the Dateiablage. The
 * view allows no OR, so the query has one group at most; the open
 * folder arrives in it as a folder filter. Without sort: the results
 * keep the view's order, by name with folders first, also with words
 * (PRD 011, "Results can be sorted"); directions are sent explicitly.
 */
export function fileCriteriaOf(query: ParsedQuery): FileCriteria {
  const criteria = criteriaFor(query, "file")[0] ?? EMPTY_CRITERIA;
  const filters = (name: Criteria["filters"][number]["name"]) =>
    criteria.filters
      .filter((filter) => filter.name === name)
      .map((filter) => ({ values: filter.values, negated: filter.negated }));
  const ranges = (field: Criteria["dates"][number]["field"]) =>
    criteria.dates
      .filter((date) => date.field === field)
      .map((date) => ({
        ...(date.from === undefined ? {} : { from: date.from }),
        ...(date.to === undefined ? {} : { to: date.to }),
      }));
  const sort = fileSortOf(criteria.sort) ?? {
    field: "name" as const,
    direction: defaultSort("file").direction,
  };
  return {
    words: criteria.words,
    phrases: criteria.phrases,
    excluded: criteria.excluded,
    folders: filters("folder"),
    uploadedBy: filters("by"),
    changedBy: filters("changed-by"),
    formats: filters("format"),
    uploaded: ranges("uploaded"),
    changed: ranges("changed"),
    sort: { field: API_FIELD[sort.field], direction: sort.direction },
  };
}

/** The sort of a query as a field of the Dateiablage, or null. */
function fileSortOf(
  sort: Sort | undefined,
): { readonly field: FileSortField; readonly direction: SortDirection } | null {
  const field = FILE_SORT_FIELDS.find((candidate) => candidate === sort?.field);
  return sort === undefined || field === undefined
    ? null
    : { field, direction: sort.direction };
}

/**
 * The order of the table for a query: by name without sort:, else the
 * column and direction of sort:; null for a sort without a column, such
 * as sort:von.
 */
export function tableSortOf(query: ParsedQuery): FilesSort | null {
  const sort = fileSortOf(query.sort) ?? { field: "name", direction: "asc" };
  const column = COLUMN[sort.field];
  return column === undefined
    ? null
    : {
        column,
        direction: sort.direction === "asc" ? "ascending" : "descending",
      };
}

/**
 * The query with the order a column heading chose. The default, by name
 * A to Z, is not written (PRD 011, "Filter controls write the query").
 */
export function withTableSort(text: string, sort: FilesSort): string {
  const direction = sort.direction === "ascending" ? "asc" : "desc";
  const field = FILE_SORT_FIELDS.find(
    (candidate) => COLUMN[candidate] === sort.column,
  );
  if (field === undefined || (field === "name" && direction === "asc")) {
    return withSort(text, null);
  }
  return withSort(text, { field, direction });
}

/**
 * What the sort menu shows: name without sort:, the field of a sort:
 * in its natural direction, and custom for any other, such as
 * sort:name-ab.
 */
export function sortChoiceOf(query: ParsedQuery): FileSortChoice {
  const sort = fileSortOf(query.sort);
  if (query.sort === undefined) {
    return "name";
  }
  return sort === null || sort.direction !== NATURAL[sort.field]
    ? "custom"
    : sort.field;
}

/**
 * The query with the sort the menu chose, in its natural direction. The
 * default, by name, is not written.
 */
export function withSortChoice(text: string, field: FileSortField): string {
  return field === "name"
    ? withSort(text, null)
    : withSort(text, { field, direction: NATURAL[field] });
}

/**
 * What the format menu shows: all without format:, the format a single
 * format: names, as a group such as bild or as pdf, and custom for
 * anything else.
 */
export function formatChoiceOf(query: ParsedQuery): FileFormatChoice {
  const formats = query.tokens.filter(
    (token) => token.type === "keyword" && token.keyword === "format",
  );
  const [only] = formats;
  if (only === undefined) {
    return "all";
  }
  if (formats.length > 1 || only.negated || only.type !== "keyword") {
    return "custom";
  }
  const value = folded(only.value);
  return (
    FILE_FORMATS.find((format) =>
      spellingsOf(format).some((spelling) => folded(spelling) === value),
    ) ?? "custom"
  );
}

/**
 * The query with the format the menu chose: format: removed for every
 * format, else format: with the German name of the group, or pdf. The
 * rest of the query stays as typed.
 */
export function withFormatChoice(
  text: string,
  choice: "all" | FileFormat,
): string {
  if (choice === "all") {
    return withKeyword(text, "format", null);
  }
  const [german = choice] = spellingsOf(choice);
  return withKeyword(text, "format", [german]);
}

/** The query without the keywords of the filter menu, for its reset. */
export function withoutFilters(text: string): string {
  return withSort(withKeyword(text, "format", null), null);
}

/**
 * Where a search result lies, for the line under its name: the folders
 * from the Ablage down, or null for an Ablage.
 */
export function locationOf(hit: FileSearchHit): string | null {
  return hit.path.length === 0 ? null : hit.path.join(" / ");
}

/**
 * How a search result shows what it matched: the parts of its name, in
 * the guess look when the name only resembles the words, where it lies,
 * and whether it lies in a folder that can be opened.
 */
export function foundMatchOf(
  hit: FileSearchHit,
): Pick<FoundRowItem, "highlights" | "isGuess" | "location" | "hasFolder"> {
  return {
    highlights: hit.highlights,
    isGuess: hit.guessed,
    location: locationOf(hit) ?? undefined,
    hasFolder: hit.directoryId !== null,
  };
}

/**
 * The spellings of a format, German first: those of its group in the
 * query language, or the extension itself.
 */
function spellingsOf(format: FileFormat): readonly string[] {
  const group = keywordsFor(viewScope("files"))
    .find((keyword) => keyword.keyword === "format")
    ?.values?.find((value) => value.value === format);
  return group === undefined ? [format] : [group.de, group.en];
}

/** A value ignoring case and accents, as the query language reads it. */
function folded(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ß/gu, "ss")
    .toLowerCase();
}

/** Whether some of the results found are only guesses. */
export function guessesOf(hits: readonly FileSearchHit[]): Guesses {
  return hits.some((hit) => hit.guessed) ? "some" : "none";
}
