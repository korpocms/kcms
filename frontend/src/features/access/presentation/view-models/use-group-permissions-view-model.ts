import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type {
  AccessFacade,
  AccessGroupPermissions,
  GroupPermissionsChangeResult,
} from "../../domain/public-api/access-facade";
import type {
  GroupPermissionsState,
  PermissionSection,
  PermissionsContent,
} from "../views/group-permissions-view";

/**
 * The group being edited: its reference, such as
 * semesters.position:<id>, and its name for display.
 */
export type GroupPermissionsTarget = {
  readonly group: string;
  readonly name: string;
};

type Notice = "none" | "unknown-permission" | "failed";

const queryKey = (group: string) =>
  ["access", "groupPermissions", group] as const;

/**
 * The state and actions of the editor of a group's permissions. The
 * ticked permissions start as the group's and are saved all at once.
 * After saving, the editor closes through onClose and shows a toast.
 */
export function useGroupPermissionsViewModel(
  facade: AccessFacade,
  target: GroupPermissionsTarget | null,
  onClose: () => void,
) {
  const queryClient = useQueryClient();
  // The ticks as changed, for the group they were changed for.
  const [draft, setDraft] = useState<{
    readonly group: string;
    readonly permissions: readonly string[];
  }>();
  const [notice, setNotice] = useState<Notice>("none");
  const [toast, setToast] = useState<GroupPermissionsState["toast"]>({
    kind: "none",
  });
  const group = target?.group;
  const permissions = useQuery({
    queryKey: queryKey(group ?? ""),
    queryFn: () => facade.groupPermissions(group ?? ""),
    enabled: group !== undefined,
  });
  const selected =
    draft !== undefined && draft.group === group
      ? draft.permissions
      : (permissions.data?.permissions ?? []);

  const close = (): void => {
    setDraft(undefined);
    setNotice("none");
    onClose();
  };

  const save = useMutation({
    mutationFn: (input: {
      target: GroupPermissionsTarget;
      permissions: readonly string[];
    }): Promise<GroupPermissionsChangeResult> =>
      facade.setGroupPermissions(input.target.group, input.permissions),
    onSuccess: (result, input) => {
      if (result.kind === "unknown-permission") {
        setNotice("unknown-permission");
        return queryClient.invalidateQueries({
          queryKey: queryKey(input.target.group),
        });
      }
      queryClient.setQueryData(
        queryKey(input.target.group),
        result.permissions,
      );
      setToast((last) => ({
        kind: "saved",
        key: last.kind === "saved" ? last.key + 1 : 1,
        name: input.target.name,
      }));
      close();
    },
    onError: () => setNotice("failed"),
  });

  const content: PermissionsContent = permissions.isPending
    ? { kind: "loading" }
    : permissions.isError
      ? { kind: "failed" }
      : { kind: "loaded", sections: sections(permissions.data, selected) };
  const state: GroupPermissionsState = {
    panel:
      target === null
        ? { kind: "closed" }
        : {
            kind: "open",
            groupName: target.name,
            content,
            notice,
            submitState: save.isPending
              ? "pending"
              : content.kind === "loaded"
                ? "enabled"
                : "disabled",
          },
    toast,
  };

  return {
    state,
    onToggle: (name: string, isSelected: boolean) => {
      if (group === undefined) {
        return;
      }
      setDraft({
        group,
        permissions: isSelected
          ? [...selected.filter((other) => other !== name), name]
          : selected.filter((other) => other !== name),
      });
    },
    onSubmit: () => {
      if (target !== null && permissions.isSuccess && !save.isPending) {
        // Only names the catalog still lists; the server refuses others.
        const catalog = new Set(
          permissions.data.catalog.map((entry) => entry.name),
        );
        save.mutate({
          target,
          permissions: selected.filter((name) => catalog.has(name)),
        });
      }
    },
    onClose: () => {
      if (!save.isPending) {
        close();
      }
    },
  };
}

/** The catalog grouped by source, both in catalog order. */
function sections(
  data: AccessGroupPermissions,
  selected: readonly string[],
): PermissionSection[] {
  const bySource = new Map<
    string,
    PermissionSection["permissions"][number][]
  >();
  for (const entry of data.catalog) {
    const list = bySource.get(entry.source) ?? [];
    list.push({
      name: entry.name,
      label: entry.label,
      description: entry.description,
      isSelected: selected.includes(entry.name),
    });
    bySource.set(entry.source, list);
  }
  return [...bySource].map(([source, permissions]) => ({
    source,
    permissions,
  }));
}
