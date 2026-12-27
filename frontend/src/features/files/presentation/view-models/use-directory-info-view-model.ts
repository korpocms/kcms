import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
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
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<DirectoryInfoTarget | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const info = useQuery({
    queryKey: [...FILES_QUERY_KEY, "info", target?.id ?? null],
    queryFn: () => (target === null ? null : facade.directoryInfo(target.id)),
    enabled: target !== null,
  });
  const query = editor?.query.trim() ?? "";
  const groups = useQuery({
    queryKey: [...FILES_QUERY_KEY, "groups", query],
    queryFn: () => facade.searchGroups(query),
    enabled: editor !== null,
    placeholderData: keepPreviousData,
  });
  const save = useMutation({
    mutationFn: (change: {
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

  const options: readonly FileGroupOption[] = groups.data ?? [];
  const update = (
    change: (grants: readonly GrantItem[]) => readonly GrantItem[],
  ): void => {
    if (editor !== null && !save.isPending) {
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
              results: groups.isError
                ? { kind: "failed" }
                : groups.data === undefined
                  ? { kind: "loading" }
                  : { kind: "loaded", options },
              problem: editor.problem,
              busy: save.isPending ? "pending" : "enabled",
            },
    },
    onClose: () => show(null),
    onEdit: () => {
      if (info.data?.canEditGrants) {
        setEditor({
          grants: info.data.grants.map(grantItem),
          query: "",
          problem: "none",
        });
      }
    },
    onEditorClose: () => {
      if (!save.isPending) {
        setEditor(null);
      }
    },
    onSave: () => {
      if (editor === null || save.isPending) {
        return;
      }
      save.mutate(
        { id: target.id, grants: editor.grants },
        {
          onSuccess: async (outcome) => {
            const problem = saveProblem(outcome);
            if (problem === "none") {
              setEditor(null);
              await queryClient.invalidateQueries({
                queryKey: FILES_QUERY_KEY,
              });
            } else {
              setEditor({ ...editor, problem });
            }
          },
          onError: () => setEditor({ ...editor, problem: "failed" }),
        },
      );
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

function content(info: {
  readonly isError: boolean;
  readonly data: FileDirectoryInfo | null | undefined;
}): DirectoryInfoState["content"] {
  // A directory that is gone or no longer readable cannot be described.
  if (info.isError || info.data === null) {
    return { kind: "failed" };
  }
  if (info.data === undefined) {
    return { kind: "loading" };
  }
  return {
    kind: "loaded",
    grants: info.data.grants.map(grantItem),
    edit: info.data.canEditGrants ? "allowed" : "denied",
    files: info.data.files,
    directories: info.data.directories,
    size: info.data.size,
    createdAt: info.data.createdAt,
    createdBy: info.data.createdBy,
    updatedAt: info.data.updatedAt,
    updatedBy: info.data.updatedBy,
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

function saveProblem(outcome: FileSetGrantsOutcome): GrantsProblem {
  switch (outcome.kind) {
    case "saved":
      return "none";
    case "refused":
      return outcome.reason;
  }
}
