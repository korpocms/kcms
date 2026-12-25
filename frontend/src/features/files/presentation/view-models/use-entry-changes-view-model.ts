import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type {
  FileChangeRefusalReason,
  FileConflictChoice,
  FileCrumb,
  FileDeleteOutcome,
  FileMoveOutcome,
  FileRenameOutcome,
  FilesFacade,
} from "../../domain/public-api/files-facade";
import type {
  ChangeProblem,
  ChangesProps,
  ChangesState,
  MoveConflictChoice,
  MovePicker,
  RenameFieldProblem,
} from "../views/entry-changes";
import { FILES_QUERY_KEY, listingQuery } from "./use-files-view-model";

/**
 * The change under way: renaming an entry, moving entries with the
 * directories the picker has opened from the top down, or deleting
 * entries.
 */
type Action =
  | { readonly kind: "none" }
  | {
      readonly kind: "rename";
      readonly id: string;
      readonly original: string;
      readonly name: string;
      readonly field: RenameFieldProblem;
      readonly problem: ChangeProblem;
    }
  | {
      readonly kind: "move";
      readonly ids: readonly string[];
      readonly opened: readonly FileCrumb[];
      readonly onConflict: MoveConflictChoice;
      readonly problem: ChangeProblem;
    }
  | {
      readonly kind: "delete";
      readonly ids: readonly string[];
      readonly problem: ChangeProblem;
    };

const NONE: Action = { kind: "none" };

/**
 * The selection of the rows of the directory, or of the top for null, and
 * renaming, moving, and deleting its entries. A move picks its target by
 * browsing from the top; only a directory the user may write in, other
 * than the one the entries are in, can take it, and the access it changes
 * and the names in the way show before it runs. Deleting first counts
 * what goes with the entries.
 */
export function useEntryChangesViewModel(
  facade: FilesFacade,
  directoryId: string | null,
): ChangesProps {
  const queryClient = useQueryClient();
  const listing = useQuery(listingQuery(facade, directoryId));
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [isSelecting, setSelecting] = useState(false);
  const [action, setAction] = useState<Action>(NONE);
  const entries = listing.data?.entries ?? [];
  const reload = () =>
    queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEY });

  const pickerId =
    action.kind === "move" ? (action.opened.at(-1)?.id ?? null) : null;
  const picked = useQuery({
    ...listingQuery(facade, pickerId),
    enabled: action.kind === "move",
  });
  const moveIds = action.kind === "move" ? action.ids : [];
  const canTake =
    action.kind === "move" &&
    pickerId !== null &&
    pickerId !== directoryId &&
    picked.data?.directory?.canWrite === true;
  const movePreview = useQuery({
    queryKey: [...FILES_QUERY_KEY, "movePreview", moveIds, pickerId],
    queryFn: () => facade.previewMove(moveIds, pickerId ?? ""),
    enabled: canTake,
  });
  const deleteIds = action.kind === "delete" ? action.ids : [];
  const deletePreview = useQuery({
    queryKey: [...FILES_QUERY_KEY, "deletePreview", deleteIds],
    queryFn: () => facade.previewDelete(deleteIds),
    enabled: action.kind === "delete",
  });

  const done = (ids: readonly string[]) => {
    setAction(NONE);
    setSelected((current) => current.filter((id) => !ids.includes(id)));
    void reload();
  };
  const rename = useMutation({
    mutationFn: (input: { id: string; name: string }) =>
      facade.rename(input.id, input.name),
  });
  const move = useMutation({
    mutationFn: (input: {
      ids: readonly string[];
      targetId: string;
      onConflict: FileConflictChoice;
    }) => facade.move(input.ids, input.targetId, input.onConflict),
  });
  const remove = useMutation({
    mutationFn: (ids: readonly string[]) => facade.delete(ids),
  });
  const busy =
    rename.isPending || move.isPending || remove.isPending
      ? "pending"
      : "enabled";

  const present = selected.filter((id) =>
    entries.some((entry) => entry.id === id),
  );
  const what = (ids: readonly string[]) => ({
    count: ids.length,
    name: entries.find((entry) => entry.id === ids[0])?.name ?? "",
  });

  const submit = (): void => {
    if (busy === "pending") {
      return;
    }
    switch (action.kind) {
      case "none":
        return;
      case "rename": {
        const name = action.name.trim();
        if (name === "") {
          setAction({ ...action, field: "missing" });
          return;
        }
        rename.mutate(
          { id: action.id, name },
          {
            onSuccess: (outcome) => {
              const problems = renameProblems(outcome);
              if (problems === "renamed") {
                done([]);
              } else {
                setAction({ ...action, ...problems });
              }
            },
            onError: () => setAction({ ...action, problem: "failed" }),
          },
        );
        return;
      }
      case "move": {
        const preview = movePreview.data;
        if (!canTake || pickerId === null || preview?.kind !== "preview") {
          return;
        }
        const onConflict =
          preview.preview.conflicts.length === 0 ? "ask" : action.onConflict;
        move.mutate(
          { ids: action.ids, targetId: pickerId, onConflict },
          {
            onSuccess: (outcome) => {
              const problem = moveProblem(outcome);
              if (problem === "none") {
                done(action.ids);
              } else {
                setAction({ ...action, problem });
                void movePreview.refetch();
              }
            },
            onError: () => setAction({ ...action, problem: "failed" }),
          },
        );
        return;
      }
      case "delete":
        if (deletePreview.data?.kind !== "preview") {
          return;
        }
        remove.mutate(action.ids, {
          onSuccess: (outcome) => {
            const problem = deleteProblem(outcome);
            if (problem === "none") {
              done(action.ids);
            } else {
              setAction({ ...action, problem });
            }
          },
          onError: () => setAction({ ...action, problem: "failed" }),
        });
    }
  };

  const state = ((): ChangesState["dialog"] => {
    switch (action.kind) {
      case "none":
        return { kind: "none" };
      case "rename":
        return { ...action, busy };
      case "move": {
        const preview = movePreview.data;
        const refused =
          canTake && preview?.kind === "refused" ? preview.reason : null;
        return {
          kind: "move",
          what: what(action.ids),
          picker: picker(action, picked, canTake, directoryId, movePreview),
          onConflict: action.onConflict,
          problem:
            action.problem === "none" && refused !== null
              ? refusalProblem(refused)
              : action.problem,
          submit: canTake && preview?.kind === "preview" ? busy : "disabled",
        };
      }
      case "delete": {
        const preview = deletePreview.data;
        return {
          kind: "delete",
          preview:
            preview?.kind === "preview"
              ? {
                  kind: "loaded",
                  files: preview.files,
                  directories: preview.directories,
                }
              : deletePreview.isError || preview?.kind === "refused"
                ? { kind: "failed" }
                : { kind: "loading" },
          problem:
            action.problem === "none" && preview?.kind === "refused"
              ? refusalProblem(preview.reason)
              : action.problem,
          submit: preview?.kind === "preview" ? busy : "disabled",
        };
      }
    }
  })();

  return {
    state: {
      selected: present,
      isSelecting,
      dialog: state,
    },
    onSelectionChange: setSelected,
    onStartSelecting: () => setSelecting(true),
    onStopSelecting: () => {
      setSelecting(false);
      setSelected([]);
    },
    onRename: (id) => {
      const entry = entries.find((candidate) => candidate.id === id);
      if (entry !== undefined) {
        setAction({
          kind: "rename",
          id,
          original: entry.name,
          name: entry.name,
          field: "none",
          problem: "none",
        });
      }
    },
    onMove: (ids) =>
      setAction({
        kind: "move",
        ids,
        // The picker starts where the entries are.
        opened: currentPath(listing.data?.directory ?? null),
        onConflict: "keepBoth",
        problem: "none",
      }),
    onDelete: (ids) => setAction({ kind: "delete", ids, problem: "none" }),
    onNameChange: (name) => {
      if (action.kind === "rename") {
        setAction({ ...action, name, field: "none", problem: "none" });
      }
    },
    onPickerOpen: (id) => {
      const folder = picked.data?.entries.find((entry) => entry.id === id);
      if (action.kind === "move" && folder !== undefined) {
        setAction({
          ...action,
          opened: [...action.opened, { id: folder.id, name: folder.name }],
          problem: "none",
        });
      }
    },
    onPickerBack: () => {
      if (action.kind === "move") {
        setAction({
          ...action,
          opened: action.opened.slice(0, -1),
          problem: "none",
        });
      }
    },
    onConflictChoice: (onConflict) => {
      if (action.kind === "move") {
        setAction({ ...action, onConflict, problem: "none" });
      }
    },
    onSubmit: submit,
    onClose: () => {
      if (busy !== "pending") {
        setAction(NONE);
      }
    },
  };
}

function currentPath(
  directory: { id: string; name: string; path: readonly FileCrumb[] } | null,
): readonly FileCrumb[] {
  return directory === null
    ? []
    : [...directory.path, { id: directory.id, name: directory.name }];
}

function picker(
  action: Extract<Action, { kind: "move" }>,
  picked: {
    readonly data: Awaited<ReturnType<FilesFacade["list"]>> | undefined;
    readonly isError: boolean;
  },
  canTake: boolean,
  directoryId: string | null,
  preview: {
    readonly data: Awaited<ReturnType<FilesFacade["previewMove"]>> | undefined;
    readonly isError: boolean;
  },
): MovePicker {
  const here = action.opened.at(-1);
  const data = picked.data;
  return {
    location:
      here === undefined
        ? { kind: "top" }
        : {
            kind: "directory",
            name: here.name,
            path: action.opened.slice(0, -1).map((crumb) => crumb.name),
          },
    folders:
      picked.isError || data === null
        ? { kind: "failed" }
        : data === undefined
          ? { kind: "loading" }
          : {
              kind: "loaded",
              items: data.entries
                .filter(
                  (entry) =>
                    entry.kind === "directory" &&
                    !action.ids.includes(entry.id),
                )
                .map((entry) => ({ id: entry.id, name: entry.name })),
            },
    target: target(here, data, canTake, directoryId, preview),
  };
}

function target(
  here: FileCrumb | undefined,
  data: Awaited<ReturnType<FilesFacade["list"]>> | undefined,
  canTake: boolean,
  directoryId: string | null,
  preview: {
    readonly data: Awaited<ReturnType<FilesFacade["previewMove"]>> | undefined;
    readonly isError: boolean;
  },
): MovePicker["target"] {
  if (here === undefined) {
    return { kind: "unavailable", reason: "top" };
  }
  if (here.id === directoryId) {
    return { kind: "unavailable", reason: "same" };
  }
  if (data === undefined) {
    return { kind: "unavailable", reason: "loading" };
  }
  if (!canTake) {
    return { kind: "unavailable", reason: "readOnly" };
  }
  const outcome = preview.data;
  return {
    kind: "chosen",
    name: here.name,
    preview:
      outcome?.kind === "preview"
        ? {
            kind: "loaded",
            gains: outcome.preview.gains.map((group) => group.name),
            loses: outcome.preview.loses.map((group) => group.name),
            conflicts:
              outcome.preview.conflicts.length === 0
                ? { kind: "none" }
                : { kind: "some", names: outcome.preview.conflicts },
          }
        : preview.isError || outcome?.kind === "refused"
          ? { kind: "failed" }
          : { kind: "loading" },
  };
}

function refusalProblem(reason: FileChangeRefusalReason): ChangeProblem {
  switch (reason) {
    case "gone":
      return "gone";
    case "notPermitted":
      return "notPermitted";
    case "intoOwnSubtree":
      return "intoOwnSubtree";
    case "backup":
      return "backup";
    case "maintenance":
      return "maintenance";
    case "invalidName":
      return "failed";
  }
}

function renameProblems(
  outcome: FileRenameOutcome,
):
  | "renamed"
  | { readonly field: RenameFieldProblem; readonly problem: ChangeProblem } {
  switch (outcome.kind) {
    case "renamed":
      return "renamed";
    case "nameTaken":
      return { field: "taken", problem: "none" };
    case "refused":
      return outcome.reason === "invalidName"
        ? { field: "invalid", problem: "none" }
        : { field: "none", problem: refusalProblem(outcome.reason) };
  }
}

function moveProblem(outcome: FileMoveOutcome): ChangeProblem {
  switch (outcome.kind) {
    case "moved":
      return "none";
    case "nameTaken":
      return "nameTaken";
    case "refused":
      return refusalProblem(outcome.reason);
  }
}

function deleteProblem(outcome: FileDeleteOutcome): ChangeProblem {
  switch (outcome.kind) {
    case "deleted":
      return "none";
    case "refused":
      return refusalProblem(outcome.reason);
  }
}
