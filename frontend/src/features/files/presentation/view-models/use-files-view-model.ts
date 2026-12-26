import {
  type InfiniteData,
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
  type UseInfiniteQueryResult,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useQuerySearch } from "../../../../core/search-query/public-api/query-search";
import type { ParsedQuery } from "../../../../core/search-query/public-api/search-query";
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
  FileRowItem,
  FileSuggestion,
  FilesFilter,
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
  replacesFolder,
  sortChoiceOf,
  tableSortOf,
  withSortChoice,
  withTableSort,
  withoutFilters,
} from "./file-search";
import { pickFile } from "./pick-file";

/**
 * Every query of the Dateiablage starts with this key, so a change can
 * invalidate them all at once.
 */
export const FILES_QUERY_KEY = ["files"] as const;

export function listingQuery(facade: FilesFacade, directoryId: string | null) {
  return queryOptions({
    queryKey: [...FILES_QUERY_KEY, "list", directoryId],
    queryFn: () => facade.list(directoryId),
  });
}

/** How many entries one page of search results holds. */
export const FILES_SEARCH_PAGE_SIZE = 100;

/**
 * The directories and files a search of the Dateiablage finds, page by
 * page. While a changed search loads, the results of the previous one
 * stay.
 */
export function fileSearchQuery(facade: FilesFacade, criteria: FileCriteria) {
  return infiniteQueryOptions({
    queryKey: [...FILES_QUERY_KEY, "search", criteria],
    queryFn: ({ pageParam }) =>
      facade.search({
        ...criteria,
        offset: pageParam,
        limit: FILES_SEARCH_PAGE_SIZE,
      }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.entries.length, 0);
      return last.entries.length > 0 && loaded < last.total
        ? loaded
        : undefined;
    },
    placeholderData: keepPreviousData,
  });
}

/**
 * How a change of the query came about: typing, which replaces the
 * address, or a control, which adds a history entry (PRD 011, "The
 * query is part of the URL").
 */
export type FilesQueryChange = "typing" | "control";

/**
 * Where the Dateiablage leads and what it takes from its address: the
 * address of a directory's list, or of the top for null, the move to a
 * directory, the query of the search field with its change, the search
 * of every readable file for a query, which leaves the open folder, and
 * the address of a query in the global search.
 */
export type FilesNavigation = {
  readonly href: (directoryId: string | null) => string;
  readonly openDirectory: (directoryId: string) => void;
  readonly query: string;
  readonly onQueryChange: (query: string, change: FilesQueryChange) => void;
  readonly searchEverywhere: (query: string) => void;
  readonly globalSearchHref: (query: string) => string;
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
):
  | {
      readonly state: FilesState;
      readonly onSortChange: (sort: FilesSort) => void;
      readonly onQueryChange: (query: string) => void;
      readonly onQueryCommit: () => void;
      readonly onRemoveFolder: () => void;
      readonly onSortChoice: (field: FileSortField) => void;
      readonly onFilterReset: () => void;
      readonly onLoadMore: () => void;
      readonly onShowInFolder: (id: string) => void;
      readonly onOpenDirectory: (id: string) => void;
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
  const queryClient = useQueryClient();
  const listing = useQuery(listingQuery(facade, directoryId));
  const directory = listing.data?.directory ?? null;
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
    filters: [FORMAT_FILTER],
    // An order the sort menu shows is its tag, not text too.
    tagged: (parsed) => {
      const sort = sortChoiceOf(parsed);
      return sort === "name" || sort === "custom" ? [] : ["sort"];
    },
    ...(folder === undefined ? {} : { folder }),
  });
  const typed = query.parsed;
  const settled = query.settled;
  const searching = isFileSearch(settled);
  const criteria = fileCriteriaOf(settled);
  const pages = useInfiniteQuery({
    ...fileSearchQuery(facade, criteria),
    enabled:
      searching &&
      settled.problems.length === 0 &&
      (directoryId === null || folder !== undefined),
  });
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
  const reload = () =>
    queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEY });
  const create = useMutation({
    mutationFn: (name: string) => facade.createDirectory(directoryId, name),
    onSettled: reload,
  });

  if (listing.isSuccess && listing.data === null) {
    return "missing";
  }
  const data = listing.data ?? undefined;
  const entries = data?.entries ?? [];
  const hits = pages.data?.pages.flatMap((page) => page.entries) ?? [];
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
      try {
        const outcome = await facade.upload(
          upload.target,
          upload.file,
          choice,
          (sent, total) =>
            setStatus(upload.id, {
              kind: "sending",
              fraction: total === 0 ? 1 : sent / total,
            }),
        );
        // Replacing answers nameTaken only for a directory, which is
        // never replaced: the user is asked again, without replace.
        const decided =
          choice === "ask"
            ? batchDecisions.current.get(upload.batch)
            : undefined;
        if (outcome.kind === "nameTaken" && choice !== "keepBoth") {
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
      } catch {
        finish(upload, { kind: "failed", problem: "failed" });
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
              : { kind: "sending", fraction: 0 },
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
    if (dialog.kind === "none" || create.isPending) {
      return;
    }
    const name = dialog.name.trim();
    if (name === "") {
      setDialog({ ...dialog, problem: "missing" });
      return;
    }
    create.mutate(name, {
      onSuccess: (outcome) => {
        const problem = createProblem(outcome);
        setDialog(
          problem === "none" ? { kind: "none" } : { ...dialog, problem },
        );
      },
      onError: () => setDialog({ ...dialog, problem: "failed" }),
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
      home: navigation.href(null),
      page: page(
        listing,
        data,
        sort ?? BY_NAME,
        uploads,
        canCreateRoot,
        facade,
        navigation,
      ),
      sort,
      search: searchField(query, directory?.name ?? null, navigation),
      suggestions: query.search.suggestions.map(
        (suggestion): FileSuggestion => ({
          id: suggestion.id,
          label: suggestion.label,
          onSelect: suggestion.onSelect,
          about:
            suggestion.valueId === undefined
              ? { kind: "keyword" }
              : { kind: "format", id: suggestion.valueId },
        }),
      ),
      results: searching
        ? resultsState(settled.problems.length > 0, pages, facade)
        : { kind: "none" },
      filter: {
        sections: query.sections,
        ...sortState(typed, searching ? SEARCH_SORTS : LIST_SORTS),
      },
      dialog,
      conflict: conflictState(conflicts, unfinished, applyToAll, entries),
      busy: create.isPending ? "pending" : "enabled",
    },
    onSortChange: (next) => query.write(withTableSort(typed.text, next)),
    onQueryChange: query.search.onQueryChange,
    onQueryCommit: query.search.onCommit,
    onRemoveFolder: () => navigation.searchEverywhere(typed.text),
    onSortChoice: (field) => query.write(withSortChoice(typed.text, field)),
    // One write, as query.reset() and a second write would each start
    // from the same text.
    onFilterReset: () => query.write(withoutFilters(typed.text)),
    onLoadMore: () => {
      void pages.fetchNextPage();
    },
    onShowInFolder: (id) => {
      const hit = hits.find((candidate) => candidate.id === id);
      if (hit?.directoryId != null) {
        navigation.openDirectory(hit.directoryId);
      }
    },
    onOpenDirectory: navigation.openDirectory,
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
      if (!create.isPending) {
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
 * The sort of the filter menu for a query, custom also for one the menu
 * does not offer here, such as sort:von in a listed folder.
 */
function sortState(
  query: ParsedQuery,
  sorts: readonly FileSortField[],
): Pick<FilesFilter, "sort" | "sorts"> {
  const sort = sortChoiceOf(query);
  return {
    sort: sort !== "custom" && sorts.includes(sort) ? sort : "custom",
    sorts,
  };
}

type FilePages = UseInfiniteQueryResult<
  InfiniteData<FoundFiles, number>,
  Error
>;

/**
 * The search field: the query without its tags, with its marks, the
 * open folder as a chip unless a typed ordner: replaces it, and the
 * general hint with the same query in the global search while it has
 * problems.
 */
function searchField(
  query: ReturnType<typeof useQuerySearch<never>>,
  folder: string | null,
  navigation: FilesNavigation,
): FilesSearchField {
  const hint = query.search.hint;
  return {
    query: query.search.query,
    marks: query.search.marks,
    folder:
      folder === null || replacesFolder(query.parsed)
        ? { kind: "none" }
        : { kind: "open", name: folder },
    hint:
      hint === "none"
        ? { kind: "none" }
        : { kind: hint, href: navigation.globalSearchHref(query.text) },
  };
}

/**
 * The results for the settled query: invalid while it has problems,
 * else what the server found with the parts of the names that matched.
 */
function resultsState(
  isInvalid: boolean,
  pages: FilePages,
  facade: FilesFacade,
): FilesSearchResults {
  if (isInvalid) {
    return { kind: "invalid" };
  }
  if (pages.isPending) {
    return { kind: "loading" };
  }
  if (pages.isError && pages.data === undefined) {
    return { kind: "failed" };
  }
  const found = pages.data?.pages.flatMap((page) => page.entries) ?? [];
  if (found.length === 0) {
    return { kind: "nothing-found" };
  }
  return {
    kind: "loaded",
    rows: found.map((hit) => foundRow(hit, facade)),
    guesses: guessesOf(found),
    more: moreOf(pages),
  };
}

function foundRow(hit: FileSearchHit, facade: FilesFacade): FoundRowItem {
  return { ...row(hit, facade), ...foundMatchOf(hit) };
}

function moreOf(pages: FilePages): MoreResults {
  if (pages.isFetchNextPageError) {
    return "failed";
  }
  if (pages.isFetchingNextPage) {
    return "loading";
  }
  return pages.hasNextPage ? "available" : "none";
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

/** Names are the same when they are equal without regard to letter case. */
function nameKey(name: string): string {
  return name.normalize("NFC").toLowerCase();
}

function page(
  listing: { readonly isPending: boolean; readonly isError: boolean },
  data: FileListing | undefined,
  sort: FilesSort,
  uploads: readonly UploadItem[],
  canCreateRoot: boolean,
  facade: FilesFacade,
  navigation: FilesNavigation,
): FilesState["page"] {
  if (listing.isError) {
    return { kind: "failed" };
  }
  if (listing.isPending || data === undefined) {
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
    href: navigation.href(data.directory.id),
    path: data.directory.path.map((crumb) => ({
      name: crumb.name,
      href: navigation.href(crumb.id),
    })),
    parent: data.directory.path.at(-1)?.name ?? null,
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
  }
}

function createProblem(outcome: FileCreateOutcome): NameProblem {
  switch (outcome.kind) {
    case "created":
      return "none";
    case "nameTaken":
      return "taken";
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
