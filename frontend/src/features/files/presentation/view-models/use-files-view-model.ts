import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useRef, useState } from "react";
import type {
  FileCreateOutcome,
  FileEntry,
  FileListing,
  FilesFacade,
  FileUploadOutcome,
} from "../../domain/public-api/files-facade";
import type {
  FileRowItem,
  FilesSort,
  FilesState,
  NameProblem,
  UploadItem,
  UploadProblem,
} from "../views/files-view";

/**
 * Every query of the Dateiablage starts with this key, so a change can
 * invalidate them all at once.
 */
export const FILES_QUERY_KEY = ["files"] as const;

function listingQuery(facade: FilesFacade, directoryId: string | null) {
  return queryOptions({
    queryKey: [...FILES_QUERY_KEY, "list", directoryId],
    queryFn: () => facade.list(directoryId),
  });
}

/**
 * Where the Dateiablage leads: the address of a directory's list, or of
 * the top for null, and the move to a directory.
 */
export type FilesNavigation = {
  readonly href: (directoryId: string | null) => string;
  readonly openDirectory: (directoryId: string) => void;
};

type Dialog = FilesState["dialog"];

/**
 * The state and the actions of the Dateiablage at the directory, or at
 * the top for null; missing when the directory does not exist or the
 * user may not read it, which look the same (ADR 039). canCreateRoot
 * offers new Ablagen to holders of files.manage. Uploads run one after
 * another; a file larger than the host accepts fails without being sent.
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
      readonly onOpenDirectory: (id: string) => void;
      readonly onViewFile: (id: string) => void;
      readonly onDownloadFile: (id: string) => void;
      readonly onUpload: (files: readonly File[]) => void;
      readonly onCreate: () => void;
      readonly onNameChange: (name: string) => void;
      readonly onDialogSubmit: () => void;
      readonly onDialogClose: () => void;
    }
  | "missing" {
  const queryClient = useQueryClient();
  const listing = useQuery(listingQuery(facade, directoryId));
  const [sort, setSort] = useState<FilesSort>({
    column: "name",
    direction: "ascending",
  });
  const [dialog, setDialog] = useState<Dialog>({ kind: "none" });
  const [uploads, setUploads] = useState<readonly UploadItem[]>([]);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const nextUpload = useRef(0);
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
  const find = (id: string): FileEntry | undefined =>
    entries.find((entry) => entry.id === id);

  const setStatus = (id: string, status: UploadItem["status"]): void =>
    setUploads((current) =>
      current.map((upload) =>
        upload.id === id ? { ...upload, status } : upload,
      ),
    );

  const upload = (files: readonly File[]): void => {
    if (data?.directory == null || !data.directory.canWrite) {
      return;
    }
    const target = data.directory.id;
    const limit = data.uploadLimit;
    const added = files.map((file) => {
      nextUpload.current += 1;
      return { id: String(nextUpload.current), file };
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
    for (const { id, file } of added.filter(({ file }) => file.size <= limit)) {
      queue.current = queue.current.then(async () => {
        try {
          const outcome = await facade.upload(
            target,
            file,
            "ask",
            (sent, total) =>
              setStatus(id, {
                kind: "sending",
                fraction: total === 0 ? 1 : sent / total,
              }),
          );
          setStatus(id, uploadStatus(outcome));
          if (outcome.kind === "uploaded") {
            await reload();
          }
        } catch {
          setStatus(id, { kind: "failed", problem: "failed" });
        }
      });
    }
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
        sort,
        uploads,
        canCreateRoot,
        facade,
        navigation,
      ),
      sort,
      dialog,
      busy: create.isPending ? "pending" : "enabled",
    },
    onSortChange: setSort,
    onOpenDirectory: navigation.openDirectory,
    onViewFile: (id) => openFile(id, "open"),
    onDownloadFile: (id) => openFile(id, "download"),
    onUpload: upload,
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
    name: data.directory.name,
    href: navigation.href(data.directory.id),
    path: data.directory.path.map((crumb) => ({
      name: crumb.name,
      href: navigation.href(crumb.id),
    })),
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
        case "tooLarge":
        case "noSpace":
          return "failed";
      }
  }
}
