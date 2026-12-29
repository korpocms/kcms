import { useState } from "react";
import { defineRead, latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  AccessFacade,
  AccessGroupPermissions,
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

const permissionsRead = (facade: AccessFacade, group: string) =>
  defineRead({
    key: ["access", "groupPermissions", group],
    run: (signal) => facade.groupPermissions(group, signal),
  });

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
  const cache = useReadCache();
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
  const permissions = useRead(permissionsRead(facade, group));
  const selected =
    draft !== undefined && draft.group === group
      ? draft.permissions
      : (latestData(permissions)?.permissions ?? []);

  const close = (): void => {
    setDraft(undefined);
    setNotice("none");
    setOpenGroup(undefined);
  };

  const save = useChange({
    run: (input: {
      target: GroupPermissionsTarget;
      permissions: readonly string[];
    }) => facade.setGroupPermissions(input.target.group, input.permissions),
    onOutcome: (result, input): Promise<void> | undefined => {
      const saved = permissionsRead(facade, input.target.group);
      switch (result.kind) {
        case "done":
          cache.set(saved, result.permissions);
          setToast((last) => ({
            kind: "saved",
            key: last.kind === "saved" ? last.key + 1 : 1,
            name: input.target.name,
          }));
          close();
          return undefined;
        case "unknown-permission":
          setNotice("unknown-permission");
          return cache.invalidate(saved.key);
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setNotice("failed");
          return undefined;
      }
    },
  });

  const { granted, content } = ((): {
    readonly granted: GroupPermissionsState["granted"];
    readonly content: PermissionsContent;
  } => {
    switch (permissions.kind) {
      case "idle":
      case "loading":
        return { granted: { kind: "loading" }, content: { kind: "loading" } };
      case "failed":
        return { granted: { kind: "failed" }, content: { kind: "failed" } };
      case "loaded":
        return {
          granted: { kind: "loaded", labels: grantedLabels(permissions.data) },
          content: {
            kind: "loaded",
            sections: sections(permissions.data, selected),
          },
        };
    }
  })();
  const state: GroupPermissionsState = {
    granted,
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
            submitState: save.isRunning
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
      if (permissions.kind === "loaded" && !save.isRunning) {
        // Only names the catalog still lists; the server refuses others.
        const catalog = new Set(
          permissions.data.catalog.map((entry) => entry.name),
        );
        save.start({
          target,
          permissions: selected.filter((name) => catalog.has(name)),
        });
      }
    },
    onClose: () => {
      if (!save.isRunning) {
        close();
      }
    },
  };
}

/**
 * The labels of the granted permissions the catalog lists, with those they
 * include, in its order.
 */
function grantedLabels(data: AccessGroupPermissions): readonly string[] {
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
