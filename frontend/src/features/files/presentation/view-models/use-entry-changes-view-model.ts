import { useState } from "react";
import {
  defineRead,
  latestData,
  type ReadState,
} from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  FileChangeRefusalReason,
  FileConflictChoice,
  FileCrumb,
  FileDeleteOutcome,
  FileDeletePreviewOutcome,
  FileListing,
  FileMoveOutcome,
  FileMovePreviewOutcome,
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
import { FILES_QUERY_KEY, listingRead } from "./use-files-view-model";

const movePreviewRead = (
  facade: FilesFacade,
  ids: readonly string[],
  targetId: string,
) =>
  defineRead({
    key: [...FILES_QUERY_KEY, "movePreview", ids, targetId],
    run: (signal) => facade.previewMove(ids, targetId, signal),
  });

const deletePreviewRead = (facade: FilesFacade, ids: readonly string[]) =>
  defineRead({
    key: [...FILES_QUERY_KEY, "deletePreview", ids],
    run: (signal) => facade.previewDelete(ids, signal),
  });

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
  const cache = useReadCache();
  const listing = latestData(useRead(listingRead(facade, directoryId)));
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [isSelecting, setSelecting] = useState(false);
  const [action, setAction] = useState<Action>(NONE);
  const entries = listing?.entries ?? [];

  const pickerId =
    action.kind === "move" ? (action.opened.at(-1)?.id ?? null) : null;
  const picked = useRead(
    action.kind === "move" ? listingRead(facade, pickerId) : null,
  );
  const previewRead =
    action.kind === "move" &&
    pickerId !== null &&
    pickerId !== directoryId &&
    latestData(picked)?.directory?.canWrite === true
      ? movePreviewRead(facade, action.ids, pickerId)
      : null;
  const canTake = previewRead !== null;
  const movePreview = useRead(previewRead);
  const deletePreview = useRead(
    action.kind === "delete" ? deletePreviewRead(facade, action.ids) : null,
  );

  const done = (ids: readonly string[]) => {
    setAction(NONE);
    setSelected((current) => current.filter((id) => !ids.includes(id)));
    void cache.invalidate(FILES_QUERY_KEY);
  };
  const rename = useChange({
    run: (input: { id: string; name: string }) =>
      facade.rename(input.id, input.name),
  });
  const move = useChange({
    run: (input: {
      ids: readonly string[];
      targetId: string;
      onConflict: FileConflictChoice;
    }) => facade.move(input.ids, input.targetId, input.onConflict),
  });
  const remove = useChange({
    run: (ids: readonly string[]) => facade.delete(ids),
  });
  const busy =
    rename.isRunning || move.isRunning || remove.isRunning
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
        rename.start({ id: action.id, name }, (outcome) => {
          const problems = renameProblems(outcome);
          if (problems === "renamed") {
            done([]);
          } else {
            setAction({ ...action, ...problems });
          }
        });
        return;
      }
      case "move": {
        const preview = latestData(movePreview);
        if (
          previewRead === null ||
          pickerId === null ||
          preview?.kind !== "preview"
        ) {
          return;
        }
        const onConflict =
          preview.preview.conflicts.length === 0 ? "ask" : action.onConflict;
        move.start(
          { ids: action.ids, targetId: pickerId, onConflict },
          (outcome) => {
            const problem = moveProblem(outcome);
            if (problem === "none") {
              done(action.ids);
              return;
            }
            setAction({ ...action, problem });
            // After a refusal the preview is outdated.
            if (outcome.kind === "nameTaken" || outcome.kind === "refused") {
              void cache.invalidate(previewRead.key);
            }
          },
        );
        return;
      }
      case "delete":
        if (latestData(deletePreview)?.kind !== "preview") {
          return;
        }
        remove.start(action.ids, (outcome) => {
          const problem = deleteProblem(outcome);
          if (problem === "none") {
            done(action.ids);
          } else {
            setAction({ ...action, problem });
          }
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
        const preview = latestData(movePreview);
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
        const preview = latestData(deletePreview);
        return {
          kind: "delete",
          preview: shownDeletePreview(deletePreview),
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
        opened: currentPath(listing?.directory ?? null),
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
      const folder = latestData(picked)?.entries.find(
        (entry) => entry.id === id,
      );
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

function shownDeletePreview(
  state: ReadState<FileDeletePreviewOutcome>,
): Extract<ChangesState["dialog"], { kind: "delete" }>["preview"] {
  const preview = latestData(state);
  if (preview?.kind === "preview") {
    return {
      kind: "loaded",
      files: preview.files,
      directories: preview.directories,
    };
  }
  return state.kind === "failed" || preview?.kind === "refused"
    ? { kind: "failed" }
    : { kind: "loading" };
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
  picked: ReadState<FileListing | null>,
  canTake: boolean,
  directoryId: string | null,
  preview: ReadState<FileMovePreviewOutcome>,
): MovePicker {
  const here = action.opened.at(-1);
  const data = latestData(picked);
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
      picked.kind === "failed" || data === null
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
  data: FileListing | null | undefined,
  canTake: boolean,
  directoryId: string | null,
  preview: ReadState<FileMovePreviewOutcome>,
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
  const outcome = latestData(preview);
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
        : preview.kind === "failed" || outcome?.kind === "refused"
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
  outcome: ReportedOutcome<FileRenameOutcome>,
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
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return { field: "none", problem: "failed" };
  }
}

function moveProblem(outcome: ReportedOutcome<FileMoveOutcome>): ChangeProblem {
  switch (outcome.kind) {
    case "moved":
      return "none";
    case "nameTaken":
      return "nameTaken";
    case "refused":
      return refusalProblem(outcome.reason);
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}

function deleteProblem(
  outcome: ReportedOutcome<FileDeleteOutcome>,
): ChangeProblem {
  switch (outcome.kind) {
    case "deleted":
      return "none";
    case "refused":
      return refusalProblem(outcome.reason);
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}
