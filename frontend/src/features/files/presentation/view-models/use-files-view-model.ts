import { useRef, useState } from "react";
import {
  definePagedRead,
  defineRead,
  latestData,
  type PagedReadState,
  type ReadState,
} from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import {
  usePagedRead,
  useRead,
} from "../../../../core/query/public-api/use-read";
import {
  type QueryFilter,
  useQuerySearch,
  withoutDates,
} from "../../../../core/search-query/public-api/query-search";
import { hasKeyword } from "../../../../core/search-query/public-api/search-query";
import type {
  FileConflictChoice,
  FileCreateOutcome,
  FileEntry,
  FileListing,
  FileSearchHit,
  FilesFacade,
  FileUploadOutcome,
  FoundFiles,
} from "../../domain/public-api/files-facade";
import type {
  ConflictDecision,
  DirectoryParent,
  FileRowItem,
  FileSuggestion,
  FilesSearchField,
  FilesSearchResults,
  FilesSort,
  FilesState,
  FoundRowItem,
  MoreResults,
  NameProblem,
  UploadItem,
  UploadProblem,
} from "../views/files-view";
import {
  FORMAT_FILTER,
  type FileCriteria,
  type FileSortField,
  fileCriteriaOf,
  folderValueOf,
  isFileSearch,
  foundMatchOf,
  guessesOf,
  tableSortOf,
  sortOptionsOf,
  withTableSort,
  withoutFilters,
} from "./file-search";
import { pickFile } from "./pick-file";

/**
 * Every query of the Dateiablage starts with this key, so a change can
 * invalidate them all at once.
 */
export const FILES_QUERY_KEY = ["files"] as const;

export const listingRead = (facade: FilesFacade, directoryId: string | null) =>
  defineRead({
    key: [...FILES_QUERY_KEY, "list", directoryId],
    run: (signal) => facade.list(directoryId, signal),
  });

/** How many entries one page of search results holds. */
export const FILES_SEARCH_PAGE_SIZE = 100;

/**
 * The directories and files a search of the Dateiablage finds, page by
 * page. While a changed search loads, the results of the previous one
 * stay.
 */
const fileSearchRead = (facade: FilesFacade, criteria: FileCriteria) =>
  definePagedRead({
    key: [...FILES_QUERY_KEY, "search", criteria],
    run: (offset, signal) =>
      facade.search(
        { ...criteria, offset, limit: FILES_SEARCH_PAGE_SIZE },
        signal,
      ),
    first: 0,
    next: (_last, pages) => nextOffset(pages),
    keepsPrevious: true,
  });

/** Where the page after the found ones starts, or undefined at the end. */
function nextOffset(pages: readonly FoundFiles[]): number | undefined {
  const last = pages.at(-1);
  const loaded = pages.reduce((sum, page) => sum + page.entries.length, 0);
  return last !== undefined && last.entries.length > 0 && loaded < last.total
    ? loaded
    : undefined;
}

/**
 * How a change of the query came about: typing, which replaces the
 * address, or a control, which adds a history entry (PRD 011, "The
 * query is part of the URL").
 */
export type FilesQueryChange = "typing" | "control";

/**
 * Where the Dateiablage leads and what it takes from its address: the
 * move to the Ablagen at the top or to a directory, and the query of the
 * search field with its change.
 */
export type FilesNavigation = {
  readonly openTop: () => void;
  readonly openDirectory: (directoryId: string) => void;
  readonly query: string;
  readonly onQueryChange: (query: string, change: FilesQueryChange) => void;
};

type Dialog = FilesState["dialog"];

/**
 * A file on its way into a directory. batch groups the files the user
 * added together, so a decision about one name conflict can apply to the
 * others of the batch.
 */
type PendingUpload = {
  readonly id: string;
  readonly batch: number;
  readonly file: File;
  readonly target: string;
};

/**
 * The state and the actions of the Dateiablage at the directory, or at
 * the top for null; missing when the directory does not exist or the
 * user may not read it, which look the same (ADR 039). canCreateRoot
 * offers new Ablagen to holders of files.manage. Uploads run one after
 * another; a file larger than the host accepts fails without being sent.
 * A name the directory has already is asked about one file at a time,
 * and the answer may apply to the rest of the batch.
 */
export function useFilesViewModel(
  facade: FilesFacade,
  directoryId: string | null,
  canCreateRoot: boolean,
  navigation: FilesNavigation,
  people: readonly string[] = [],
):
  | {
      readonly state: FilesState;
      readonly onSortChange: (sort: FilesSort) => void;
      readonly onQueryChange: (query: string) => void;
      readonly onQueryCommit: () => void;
      readonly onFilterReset: () => void;
      readonly onLoadMore: () => void;
      readonly onShowInFolder: (id: string) => void;
      readonly onOpenDirectory: (id: string | null) => void;
      readonly onViewFile: (id: string) => void;
      readonly onDownloadFile: (id: string) => void;
      readonly onUpload: (files: readonly File[]) => void;
      readonly onReplaceFile: (id: string) => void;
      readonly onConflictDecision: (decision: ConflictDecision) => void;
      readonly onApplyToAllChange: (applyToAll: boolean) => void;
      readonly onCreate: () => void;
      readonly onNameChange: (name: string) => void;
      readonly onDialogSubmit: () => void;
      readonly onDialogClose: () => void;
    }
  | "missing" {
  const cache = useReadCache();
  const listing = useRead(listingRead(facade, directoryId));
  const data = latestData(listing) ?? undefined;
  const directory = data?.directory ?? null;
  // The open folder limits the search once its path is known (PRD 011).
  const folder =
    directory === null
      ? undefined
      : folderValueOf(directory.path, directory.name);
  // A format the menu can show is a tag, not text; sort: stays text
  // (ADR 049).
  const query = useQuerySearch<never>({
    view: "files",
    text: navigation.query,
    onText: navigation.onQueryChange,
    filters: [
      FORMAT_FILTER,
      personFilter("by", people),
      personFilter("changed-by", people),
    ],
    // An order the sort menu shows is its tag, not text too.
    tagged: (parsed) => (hasKeyword(parsed, "sort") ? ["sort"] : []),
    dates: ["date", "changed"],
    ...(folder === undefined ? {} : { folder }),
  });
  const typed = query.parsed;
  const settled = query.settled;
  const searching = isFileSearch(settled);
  const criteria = fileCriteriaOf(settled);
  const { state: pages, loadMore } = usePagedRead(
    searching &&
      settled.problems.length === 0 &&
      (directoryId === null || folder !== undefined)
      ? fileSearchRead(facade, criteria)
      : null,
  );
  const sort = tableSortOf(typed) ?? undefined;
  const [dialog, setDialog] = useState<Dialog>({ kind: "none" });
  const [uploads, setUploads] = useState<readonly UploadItem[]>([]);
  const [unfinished, setUnfinished] = useState<readonly PendingUpload[]>([]);
  const [conflicts, setConflicts] = useState<readonly PendingUpload[]>([]);
  const [applyToAll, setApplyToAll] = useState(false);
  const batchDecisions = useRef(new Map<number, ConflictDecision>());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const nextUpload = useRef(0);
  const nextBatch = useRef(0);
  const reload = () => cache.invalidate(FILES_QUERY_KEY);
  const create = useChange({
    run: (name: string) => facade.createDirectory(directoryId, name),
    onSettled: reload,
  });

  if (listing.kind === "loaded" && listing.data === null) {
    return "missing";
  }
  const entries = data?.entries ?? [];
  const hits = latestData(pages)?.flatMap((page) => page.entries) ?? [];
  const find = (id: string): FileEntry | undefined =>
    entries.find((entry) => entry.id === id) ??
    hits.find((hit) => hit.id === id);
  const setStatus = (id: string, status: UploadItem["status"]): void =>
    setUploads((current) =>
      current.map((upload) =>
        upload.id === id ? { ...upload, status } : upload,
      ),
    );

  const finish = (upload: PendingUpload, status: UploadItem["status"]) => {
    setStatus(upload.id, status);
    setUnfinished((current) =>
      current.filter((candidate) => candidate.id !== upload.id),
    );
  };

  const decide = (upload: PendingUpload, decision: ConflictDecision): void => {
    switch (decision) {
      case "cancel":
        finish(upload, { kind: "failed", problem: "cancelled" });
        return;
      case "replace":
      case "keepBoth":
        send(upload, decision);
    }
  };

  const send = (upload: PendingUpload, choice: FileConflictChoice): void => {
    queue.current = queue.current.then(async () => {
      const outcome = await facade.upload(upload.target, upload.file, choice, {
        onStart: () => setStatus(upload.id, { kind: "sending", fraction: 0 }),
        onProgress: (sent, total) =>
          setStatus(upload.id, {
            kind: "sending",
            fraction: total === 0 ? 1 : sent / total,
          }),
      });
      // Replacing answers nameTaken only for a directory, which is
      // never replaced: the user is asked again, without replace.
      const decided =
        choice === "ask" ? batchDecisions.current.get(upload.batch) : undefined;
      if (outcome.kind === "nameTaken" && choice !== "keepBoth") {
        // Nothing is sent until the user has decided and it is its turn.
        setStatus(upload.id, { kind: "waiting" });
        if (decided === undefined) {
          setConflicts((current) => [...current, upload]);
        } else {
          decide(upload, decided);
        }
        return;
      }
      finish(upload, uploadStatus(outcome));
      if (outcome.kind === "uploaded") {
        await reload();
      }
    });
  };

  const add = (files: readonly File[], choice: FileConflictChoice): void => {
    if (data?.directory == null || !data.directory.canWrite) {
      return;
    }
    const target = data.directory.id;
    const limit = data.uploadLimit;
    nextBatch.current += 1;
    const batch = nextBatch.current;
    const added = files.map((file): PendingUpload => {
      nextUpload.current += 1;
      return { id: String(nextUpload.current), batch, file, target };
    });
    setUploads((current) => [
      ...current,
      ...added.map(
        ({ id, file }): UploadItem => ({
          id,
          name: file.name,
          status:
            file.size > limit
              ? { kind: "failed", problem: "tooLarge" }
              : { kind: "waiting" },
        }),
      ),
    ]);
    const sendable = added.filter(({ file }) => file.size <= limit);
    setUnfinished((current) => [...current, ...sendable]);
    for (const upload of sendable) {
      send(upload, choice);
    }
  };

  const conflictDecision = (decision: ConflictDecision): void => {
    const [first, ...rest] = conflicts;
    if (first === undefined) {
      return;
    }
    const others = applyToAll
      ? rest.filter((other) => other.batch === first.batch)
      : [];
    if (applyToAll) {
      batchDecisions.current.set(first.batch, decision);
    }
    setConflicts(rest.filter((other) => !others.includes(other)));
    setApplyToAll(false);
    for (const upload of [first, ...others]) {
      decide(upload, decision);
    }
  };

  const replaceFile = (id: string): void => {
    const entry = find(id);
    if (entry === undefined || entry.kind !== "file") {
      return;
    }
    // The chosen file takes the name of the one it replaces.
    pickFile((file) =>
      add(
        [
          new File([file], entry.name, {
            type: file.type,
            lastModified: file.lastModified,
          }),
        ],
        "replace",
      ),
    );
  };

  const submit = (): void => {
    if (dialog.kind === "none" || create.isRunning) {
      return;
    }
    const name = dialog.name.trim();
    if (name === "") {
      setDialog({ ...dialog, problem: "missing" });
      return;
    }
    create.start(name, (outcome) => {
      const problem = createProblem(outcome);
      setDialog(problem === "none" ? { kind: "none" } : { ...dialog, problem });
    });
  };

  const openFile = (id: string, disposition: "open" | "download"): void => {
    const entry = find(id);
    if (entry === undefined) {
      return;
    }
    const url = facade.contentUrl(entry, disposition);
    if (disposition === "open") {
      window.open(url, "_blank", "noopener");
    } else {
      // The content is sent as an attachment, so the page stays.
      window.location.assign(url);
    }
  };

  return {
    state: {
      page: page(
        listing,
        data,
        sort ?? BY_NAME,
        uploads,
        canCreateRoot,
        facade,
      ),
      sort,
      search: searchField(query),
      suggestions: query.search.suggestions.map(
        (suggestion): FileSuggestion => ({
          id: suggestion.id,
          label: suggestion.label,
          onSelect: suggestion.onSelect,
          formatId: suggestion.valueId,
          keyword:
            suggestion.keyword === "format"
              ? "format"
              : personKeyword(suggestion.keyword),
        }),
      ),
      results: searching
        ? resultsState(settled.problems.length > 0, pages, facade)
        : { kind: "none" },
      filter: {
        sections: query.sections,
        dateSections: query.dateSections,
        sortSection: query.sortSection(
          sortOptionsOf(searching ? SEARCH_SORTS : LIST_SORTS),
        ),
      },
      dialog,
      conflict: conflictState(conflicts, unfinished, applyToAll, entries),
      busy: create.isRunning ? "pending" : "enabled",
    },
    onSortChange: (next) => query.write(withTableSort(typed.text, next)),
    onQueryChange: query.search.onQueryChange,
    onQueryCommit: query.search.onCommit,
    // One write, as query.reset() and a second write would each start
    // from the same text.
    onFilterReset: () =>
      query.write(
        withoutDates(withoutFilters(typed.text), ["date", "changed"]),
      ),
    onLoadMore: loadMore,
    onShowInFolder: (id) => {
      const hit = hits.find((candidate) => candidate.id === id);
      if (hit?.directoryId != null) {
        navigation.openDirectory(hit.directoryId);
      }
    },
    onOpenDirectory: (id) =>
      id === null ? navigation.openTop() : navigation.openDirectory(id),
    onViewFile: (id) => openFile(id, "open"),
    onDownloadFile: (id) => openFile(id, "download"),
    onUpload: (files) => add(files, "ask"),
    onReplaceFile: replaceFile,
    onConflictDecision: conflictDecision,
    onApplyToAllChange: setApplyToAll,
    onCreate: () =>
      setDialog({
        kind: directoryId === null ? "createRoot" : "createDirectory",
        name: "",
        problem: "none",
      }),
    onNameChange: (name) => {
      if (dialog.kind !== "none") {
        setDialog({ ...dialog, name, problem: "none" });
      }
    },
    onDialogSubmit: submit,
    onDialogClose: () => {
      if (!create.isRunning) {
        setDialog({ kind: "none" });
      }
    },
  };
}

const BY_NAME: FilesSort = { column: "name", direction: "ascending" };

/**
 * The fields the sort menu offers: a listed folder holds only what its
 * table shows; search results also know who uploaded them and when.
 */
const LIST_SORTS: readonly FileSortField[] = [
  "name",
  "changed",
  "changed-by",
  "size",
];
const SEARCH_SORTS: readonly FileSortField[] = [
  "name",
  "changed",
  "changed-by",
  "by",
  "size",
  "uploaded",
];

/**
 * The search field: the query without its tags, with its marks, the
 * parts that do not apply, and the completions.
 */
function searchField(
  query: ReturnType<typeof useQuerySearch<never>>,
): FilesSearchField {
  return {
    query: query.search.query,
    marks: query.search.marks,
    problems: query.search.problems,
    completions: query.search.completions,
  };
}

/**
 * The results for the settled query: invalid while it has problems,
 * else what the server found with the parts of the names that matched.
 */
function resultsState(
  isInvalid: boolean,
  pages: PagedReadState<FoundFiles>,
  facade: FilesFacade,
): FilesSearchResults {
  if (isInvalid) {
    return { kind: "invalid" };
  }
  switch (pages.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      // The results from before a failed refresh stay.
      return pages.previous === undefined
        ? { kind: "failed" }
        : foundState(
            pages.previous,
            nextOffset(pages.previous) === undefined ? "none" : "available",
            facade,
          );
    case "loaded":
      return foundState(pages.data, pages.more, facade);
  }
}

function foundState(
  pages: readonly FoundFiles[],
  more: MoreResults,
  facade: FilesFacade,
): FilesSearchResults {
  const found = pages.flatMap((page) => page.entries);
  if (found.length === 0) {
    return { kind: "nothing-found" };
  }
  return {
    kind: "loaded",
    rows: found.map((hit) => foundRow(hit, facade)),
    guesses: guessesOf(found),
    more,
  };
}

function foundRow(hit: FileSearchHit, facade: FilesFacade): FoundRowItem {
  return { ...row(hit, facade), ...foundMatchOf(hit) };
}

/**
 * The first name conflict to ask about, whether the existing entry is a
 * file that may be replaced, and whether the decision may apply to the
 * rest of its batch, which it may while other files of the batch are
 * still on their way or waiting for an answer.
 */
function conflictState(
  conflicts: readonly PendingUpload[],
  unfinished: readonly PendingUpload[],
  applyToAll: boolean,
  entries: readonly FileEntry[],
): FilesState["conflict"] {
  const [first] = conflicts;
  if (first === undefined) {
    return { kind: "none" };
  }
  const key = nameKey(first.file.name);
  const existing = entries.find((entry) => nameKey(entry.name) === key);
  const others = unfinished.some(
    (other) => other.batch === first.batch && other.id !== first.id,
  );
  return {
    kind: "asking",
    name: first.file.name,
    existing: existing?.kind === "directory" ? "directory" : "file",
    applyToAll: others ? (applyToAll ? "on" : "off") : "unavailable",
  };
}

function parentOf(
  crumb: { readonly id: string; readonly name: string } | undefined,
): DirectoryParent {
  return crumb === undefined
    ? { kind: "ablage" }
    : { kind: "directory", id: crumb.id, name: crumb.name };
}

/** Names are the same when they are equal without regard to letter case. */
function nameKey(name: string): string {
  return name.normalize("NFC").toLowerCase();
}

function page(
  listing: ReadState<FileListing | null>,
  data: FileListing | undefined,
  sort: FilesSort,
  uploads: readonly UploadItem[],
  canCreateRoot: boolean,
  facade: FilesFacade,
): FilesState["page"] {
  if (listing.kind === "failed") {
    return { kind: "failed" };
  }
  if (data === undefined) {
    return { kind: "loading" };
  }
  const rows = sorted(data.entries, sort).map((entry) => row(entry, facade));
  const list = rows.length === 0 ? "empty" : "loaded";
  if (data.directory === null) {
    return {
      kind: "roots",
      list,
      rows,
      create: canCreateRoot ? "allowed" : "denied",
    };
  }
  return {
    kind: "directory",
    id: data.directory.id,
    name: data.directory.name,
    parent: parentOf(data.directory.path.at(-1)),
    access: data.directory.canWrite ? "write" : "read",
    uploadLimit: data.uploadLimit,
    list,
    rows,
    uploads,
  };
}

function row(entry: FileEntry, facade: FilesFacade): FileRowItem {
  const common = {
    id: entry.id,
    name: entry.name,
    updatedAt: entry.updatedAt,
    updatedBy: entry.updatedBy,
  };
  return entry.kind === "directory"
    ? { kind: "directory", ...common }
    : {
        kind: "file",
        ...common,
        size: entry.size ?? 0,
        isViewable: facade.isViewable(entry),
      };
}

const collator = new Intl.Collator("de-DE", {
  numeric: true,
  sensitivity: "base",
});

/**
 * The entries in the order of the sort, directories always first, and by
 * name where the column is the same.
 */
function sorted(
  entries: readonly FileEntry[],
  sort: FilesSort,
): readonly FileEntry[] {
  const sign = sort.direction === "ascending" ? 1 : -1;
  const byColumn = (a: FileEntry, b: FileEntry): number => {
    switch (sort.column) {
      case "name":
        return collator.compare(a.name, b.name);
      case "updatedAt":
        return Date.parse(a.updatedAt) - Date.parse(b.updatedAt);
      case "updatedBy":
        return collator.compare(a.updatedBy, b.updatedBy);
      case "size":
        return (a.size ?? 0) - (b.size ?? 0);
    }
  };
  const kindOrder = (entry: FileEntry): number =>
    entry.kind === "directory" ? 0 : 1;
  return [...entries].sort(
    (a, b) =>
      kindOrder(a) - kindOrder(b) ||
      sign * byColumn(a, b) ||
      collator.compare(a.name, b.name),
  );
}

function uploadStatus(outcome: FileUploadOutcome): UploadItem["status"] {
  switch (outcome.kind) {
    case "uploaded":
      return { kind: "done" };
    case "nameTaken":
      return { kind: "failed", problem: "nameTaken" };
    case "refused":
      return {
        kind: "failed",
        problem: outcome.reason satisfies UploadProblem,
      };
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
    case "cancelled":
      return { kind: "failed", problem: "failed" };
  }
}

function createProblem(
  outcome: ReportedOutcome<FileCreateOutcome>,
): NameProblem {
  switch (outcome.kind) {
    case "created":
      return "none";
    case "nameTaken":
      return "taken";
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
    case "refused":
      switch (outcome.reason) {
        case "invalidName":
          return "invalid";
        case "gone":
          return "gone";
        case "maintenance":
          return "maintenance";
        case "backup":
        case "tooLarge":
        case "noSpace":
          return "failed";
      }
  }
}

/**
 * von: or geändert-von: with every person as a value, so it offers them
 * and shows "Alle" while chosen on purpose.
 */
function personFilter(
  keyword: "by" | "changed-by",
  people: readonly string[],
): QueryFilter<never> {
  return {
    keyword,
    offers: "every",
    values: people.map((name) => ({ id: name, value: name, label: name })),
  };
}

/** The person keyword of a suggestion, by uploader unless changed-by. */
function personKeyword(keyword: string): "by" | "changed-by" {
  return keyword === "changed-by" ? "changed-by" : "by";
}
