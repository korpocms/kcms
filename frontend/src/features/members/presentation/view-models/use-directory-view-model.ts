import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type {
  MemberListEntry,
  MembersFacade,
  MembershipStatus,
} from "../../domain/public-api/members-facade";
import type {
  DirectoryFilter,
  DirectoryGroup,
  DirectoryState,
} from "../views/directory-view";
import { membersQuery, statusesQuery } from "./member-queries";

const DEFAULT_FILTER: DirectoryFilter = {
  scope: "members",
  grouping: "status",
};

/**
 * The people of the association as a grid: by default only those whose
 * status counts as member, grouped by status in the statuses' order.
 */
export function useDirectoryViewModel(facade: MembersFacade) {
  const [filter, setFilter] = useState<DirectoryFilter>(DEFAULT_FILTER);
  const members = useQuery(membersQuery(facade));
  const statuses = useQuery(statusesQuery(facade));
  const state: DirectoryState = {
    filter,
    list:
      members.isPending || statuses.isPending
        ? { kind: "loading" }
        : members.isError || statuses.isError
          ? { kind: "failed" }
          : {
              kind: "loaded",
              groups: directoryGroups(members.data, statuses.data, filter),
            },
  };
  return {
    state,
    onFilterChange: setFilter,
    onFilterReset: () => setFilter(DEFAULT_FILTER),
  };
}

/**
 * The groups the filter shows. Members keep the order they come in
 * within a group; those without a known status come last.
 */
export function directoryGroups(
  members: readonly MemberListEntry[],
  statuses: readonly MembershipStatus[],
  filter: DirectoryFilter,
): readonly DirectoryGroup[] {
  const statusOf = (member: MemberListEntry) =>
    statuses.find((status) => status.id === member.statusId);
  const shown = members.filter(
    (member) => filter.scope === "all" || statusOf(member)?.isMember === true,
  );
  const person = (member: MemberListEntry) => {
    const status = statusOf(member);
    return {
      id: member.id,
      name: `${member.firstName} ${member.lastName}`,
      status:
        status === undefined
          ? ({ kind: "none" } as const)
          : ({ kind: "named", name: status.displayName } as const),
    };
  };
  if (filter.grouping === "none") {
    return [
      { id: "all", heading: { kind: "none" }, people: shown.map(person) },
    ];
  }
  return [
    ...statuses.map((status) => ({
      id: status.id,
      heading: {
        kind: "status",
        status: { kind: "named", name: status.displayName },
      } as const,
      people: shown
        .filter((member) => member.statusId === status.id)
        .map(person),
    })),
    {
      id: "none",
      heading: { kind: "status", status: { kind: "none" } } as const,
      people: shown
        .filter((member) => statusOf(member) === undefined)
        .map(person),
    },
  ];
}
