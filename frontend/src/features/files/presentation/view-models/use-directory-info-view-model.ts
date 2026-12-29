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
  FileDirectoryInfo,
  FileGrant,
  FileGroupOption,
  FileSetGrantsOutcome,
  FilesFacade,
} from "../../domain/public-api/files-facade";
import type {
  DirectoryInfoProps,
  DirectoryInfoState,
  GrantItem,
  GrantsProblem,
} from "../views/directory-info-panel";
import type { DirectoryInfoTarget, InfoPanel } from "../views/files-view";
import { FILES_QUERY_KEY } from "./use-files-view-model";

const directoryInfoRead = (facade: FilesFacade, directoryId: string) =>
  defineRead({
    key: [...FILES_QUERY_KEY, "info", directoryId],
    run: (signal) => facade.directoryInfo(directoryId, signal),
  });

const groupsRead = (facade: FilesFacade, query: string) =>
  defineRead({
    key: [...FILES_QUERY_KEY, "groups", query],
    run: (signal) => facade.searchGroups(query, signal),
    keepsPrevious: true,
  });

type Editor = {
  readonly grants: readonly GrantItem[];
  readonly query: string;
  readonly problem: GrantsProblem;
};

/**
 * The side panel "Ordnerinfo" of the directory the user chose: its
 * access and details, and the editor for those who may change the access.
 * Saving replaces every grant and reloads the Dateiablage, since the
 * access decides what is visible.
 */
export function useDirectoryInfoViewModel(facade: FilesFacade): {
  readonly info: InfoPanel;
  readonly onShowInfo: (target: DirectoryInfoTarget) => void;
} {
  const cache = useReadCache();
  const [target, setTarget] = useState<DirectoryInfoTarget | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const info = useRead(
    target === null ? null : directoryInfoRead(facade, target.id),
  );
  const query = editor?.query.trim() ?? "";
  const groups = useRead(editor === null ? null : groupsRead(facade, query));
  const save = useChange({
    run: (change: {
      readonly id: string;
      readonly grants: readonly GrantItem[];
    }) =>
      facade.setGrants(
        change.id,
        change.grants.map((grant) => ({
          groupRef: grant.ref,
          level: grant.level,
        })),
      ),
  });

  const show = (next: DirectoryInfoTarget | null): void => {
    setTarget(next);
    setEditor(null);
  };
  if (target === null) {
    return { info: { kind: "closed" }, onShowInfo: show };
  }

  const options: readonly FileGroupOption[] = latestData(groups) ?? [];
  const update = (
    change: (grants: readonly GrantItem[]) => readonly GrantItem[],
  ): void => {
    if (editor !== null && !save.isRunning) {
      setEditor({ ...editor, grants: change(editor.grants), problem: "none" });
    }
  };
  const panel: DirectoryInfoProps = {
    state: {
      id: target.id,
      name: target.name,
      location:
        target.parent === null
          ? { kind: "root" }
          : { kind: "directory", parent: target.parent },
      content: content(info),
      editor:
        editor === null
          ? { kind: "closed" }
          : {
              kind: "open",
              grants: editor.grants,
              query: editor.query,
              results: groupResults(groups),
              problem: editor.problem,
              busy: save.isRunning ? "pending" : "enabled",
            },
    },
    onClose: () => show(null),
    onEdit: () => {
      const shown = latestData(info);
      if (shown?.canEditGrants) {
        setEditor({
          grants: shown.grants.map(grantItem),
          query: "",
          problem: "none",
        });
      }
    },
    onEditorClose: () => {
      if (!save.isRunning) {
        setEditor(null);
      }
    },
    onSave: () => {
      if (editor === null || save.isRunning) {
        return;
      }
      save.start({ id: target.id, grants: editor.grants }, (outcome) => {
        const problem = saveProblem(outcome);
        if (problem === "none") {
          setEditor(null);
          void cache.invalidate(FILES_QUERY_KEY);
        } else {
          setEditor({ ...editor, problem });
        }
      });
    },
    onLevelChange: (ref, level) =>
      update((grants) =>
        grants.map((grant) =>
          grant.ref === ref ? { ...grant, level } : grant,
        ),
      ),
    onRemove: (ref) =>
      update((grants) => grants.filter((grant) => grant.ref !== ref)),
    onAdd: (ref) =>
      update((grants) => [
        ...grants,
        ...options
          .filter((option) => option.ref === ref)
          .map(
            (option): GrantItem => ({
              ref: option.ref,
              group: {
                kind: "known",
                name: option.name,
                groupKind: option.kind,
              },
              level: "read",
            }),
          ),
      ]),
    onQueryChange: (next) => {
      if (editor !== null) {
        setEditor({ ...editor, query: next });
      }
    },
  };
  return { info: { kind: "open", panel }, onShowInfo: show };
}

type EditorResults = Extract<
  DirectoryInfoState["editor"],
  { kind: "open" }
>["results"];

function groupResults(
  groups: ReadState<readonly FileGroupOption[]>,
): EditorResults {
  switch (groups.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return { kind: "loaded", options: groups.data };
  }
}

function content(
  info: ReadState<FileDirectoryInfo | null>,
): DirectoryInfoState["content"] {
  switch (info.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      // A directory that is gone or no longer readable cannot be described.
      return info.data === null ? { kind: "failed" } : loadedContent(info.data);
  }
}

function loadedContent(info: FileDirectoryInfo): DirectoryInfoState["content"] {
  return {
    kind: "loaded",
    grants: info.grants.map(grantItem),
    edit: info.canEditGrants ? "allowed" : "denied",
    files: info.files,
    directories: info.directories,
    size: info.size,
    createdAt: info.createdAt,
    createdBy: info.createdBy,
    updatedAt: info.updatedAt,
    updatedBy: info.updatedBy,
  };
}

function grantItem(grant: FileGrant): GrantItem {
  const group = grant.group;
  return {
    ref: group.ref,
    group: group.stale
      ? { kind: "stale" }
      : {
          kind: group.archived ? "archived" : "known",
          name: group.name,
          groupKind: group.kind,
        },
    level: grant.level,
  };
}

function saveProblem(
  outcome: ReportedOutcome<FileSetGrantsOutcome>,
): GrantsProblem {
  switch (outcome.kind) {
    case "saved":
      return "none";
    case "refused":
      return outcome.reason;
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}
