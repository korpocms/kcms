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
 * The group whose permissions are shown: its reference, such as
 * semesters.position:<id>, its name for display, and the host's
 * description of who gets the permissions in addition to their others.
 * A locked group, such as an archived position, shows its permissions
 * without offering to change them; the server refuses that too.
 */
export type GroupPermissionsTarget = {
  readonly group: string;
  readonly name: string;
  readonly description: string;
  readonly isLocked?: boolean;
};

type Notice = "none" | "unknown-permission" | "failed";

const queryKey = (group: string) =>
  ["access", "groupPermissions", group] as const;

/**
 * The state and actions of a group's permissions: the granted ones as a
 * list, and the panel that edits them. The ticked permissions start as
 * the group's and are saved all at once. After saving, the panel closes
 * and a toast shows.
 */
export function useGroupPermissionsViewModel(
  facade: AccessFacade,
  target: GroupPermissionsTarget,
) {
  const queryClient = useQueryClient();
  // The group the panel is open for; it closes when the group changes.
  const [openGroup, setOpenGroup] = useState<string>();
  // The ticks as changed, for the group they were changed for.
  const [draft, setDraft] = useState<{
    readonly group: string;
    readonly permissions: readonly string[];
  }>();
  const [notice, setNotice] = useState<Notice>("none");
  const [toast, setToast] = useState<GroupPermissionsState["toast"]>({
    kind: "none",
  });
  const group = target.group;
  const permissions = useQuery({
    queryKey: queryKey(group),
    queryFn: () => facade.groupPermissions(group),
  });
  const selected =
    draft !== undefined && draft.group === group
      ? draft.permissions
      : (permissions.data?.permissions ?? []);

  const close = (): void => {
    setDraft(undefined);
    setNotice("none");
    setOpenGroup(undefined);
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
    granted: permissions.isPending
      ? { kind: "loading" }
      : permissions.isError
        ? { kind: "failed" }
        : { kind: "loaded", labels: granted(permissions.data) },
    description: target.description,
    editing: target.isLocked === true ? "locked" : "allowed",
    panel:
      openGroup !== group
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
    onEdit: () => {
      // A notice or ticks left from another group start afresh.
      setDraft(undefined);
      setNotice("none");
      setOpenGroup(group);
    },
    onToggle: (name: string, isSelected: boolean) => {
      setDraft({
        group,
        permissions: isSelected
          ? [...selected.filter((other) => other !== name), name]
          : selected.filter((other) => other !== name),
      });
    },
    onSubmit: () => {
      if (permissions.isSuccess && !save.isPending) {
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

/**
 * The labels of the granted permissions the catalog lists, with those they
 * include, in its order.
 */
function granted(data: AccessGroupPermissions): readonly string[] {
  return data.catalog
    .filter(
      (entry) =>
        data.permissions.includes(entry.name) ||
        includedIn(data, data.permissions, entry.name).kind === "included",
    )
    .map((entry) => entry.label);
}

/** Whether a selected permission includes the named one, the first. */
function includedIn(
  data: AccessGroupPermissions,
  selected: readonly string[],
  name: string,
): PermissionSection["permissions"][number]["inclusion"] {
  const including = data.catalog.find(
    (entry) => selected.includes(entry.name) && entry.implies.includes(name),
  );
  return including === undefined
    ? { kind: "none" }
    : { kind: "included", by: including.label };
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
      inclusion: includedIn(data, selected, entry.name),
    });
    bySource.set(entry.source, list);
  }
  return [...bySource].map(([source, permissions]) => ({
    source,
    permissions,
  }));
}
