import { useQueries, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type {
  MembersFacade,
  MembershipStatus,
  PersonDirectory,
} from "../../domain/public-api/members-facade";
import type {
  DirectoryFilter,
  DirectoryGroup,
  DirectoryScope,
  DirectoryState,
  PersonMark,
} from "../views/directory-view";
import { directoryQuery, photoQuery } from "./member-queries";

const DEFAULT_FILTER: DirectoryFilter = {
  scope: "members",
  status: { kind: "all" },
  grouping: "status",
  sort: "lastName",
};

type Person = PersonDirectory["people"][number];

/**
 * The people of the association as a grid for every logged-in user: by
 * default those who have neither left nor died, grouped by status in the
 * statuses' order and sorted by last name. Those who left or died can be
 * shown only when the server included them.
 */
export function useDirectoryViewModel(
  facade: MembersFacade,
  chargen: ReadonlyMap<string, readonly string[]>,
) {
  const [filter, setFilter] = useState<DirectoryFilter>(DEFAULT_FILTER);
  const directory = useQuery(directoryQuery(facade));
  // ponytail: one request per photo; a list endpoint or /media/ when lists grow large.
  const withPhoto = (directory.data?.people ?? []).filter(
    (person) => person.hasPhoto,
  );
  const photos = useQueries({
    queries: withPhoto.map((person) => photoQuery(facade, person.id)),
  });
  const pictures = new Map(
    withPhoto.map((person, index) => [person.id, photos[index]?.data ?? null]),
  );
  const state: DirectoryState = {
    filter,
    list: directory.isPending
      ? { kind: "loading" }
      : directory.isError
        ? { kind: "failed" }
        : {
            kind: "loaded",
            scopes: scopesOf(directory.data, today()),
            statuses: statusesOf(directory.data, filter.scope, today()),
            groups: directoryGroups(
              directory.data,
              filter,
              today(),
              pictures,
              chargen,
            ),
          },
  };
  return {
    state,
    onFilterChange: setFilter,
    onFilterReset: () => setFilter(DEFAULT_FILTER),
  };
}

/**
 * The scopes the filter offers with how many people each shows. Those
 * who left or died are offered only when the server included them.
 */
function scopesOf(
  directory: PersonDirectory,
  day: string,
): readonly { readonly scope: DirectoryScope; readonly count: number }[] {
  const offered: readonly DirectoryScope[] = directory.includesFormer
    ? ["members", "left", "died", "all"]
    : ["members"];
  return offered.map((scope) => ({
    scope,
    count: directory.people.filter((person) => inScope(person, scope, day))
      .length,
  }));
}

/**
 * The statuses the filter offers in their order, each with how many
 * people of the scope have it. Statuses nobody of the scope has are left
 * out.
 */
function statusesOf(
  directory: PersonDirectory,
  scope: DirectoryScope,
  day: string,
): readonly {
  readonly id: string;
  readonly name: string;
  readonly count: number;
}[] {
  const inThisScope = directory.people.filter((person) =>
    inScope(person, scope, day),
  );
  return directory.statuses
    .map((status) => ({
      id: status.id,
      name: status.displayName,
      count: inThisScope.filter((person) => person.statusId === status.id)
        .length,
    }))
    .filter((status) => status.count > 0);
}

/**
 * The groups the filter shows, each sorted as the filter says. Grouped by
 * status, the groups follow the statuses' order, those without a known
 * status last, and empty groups are left out.
 */
export function directoryGroups(
  directory: PersonDirectory,
  filter: DirectoryFilter,
  day: string,
  pictures: ReadonlyMap<string, string | null>,
  chargen: ReadonlyMap<string, readonly string[]>,
): readonly DirectoryGroup[] {
  const statuses = directory.statuses;
  const shown = directory.people
    .filter(
      (person) =>
        inScope(person, filter.scope, day) && hasStatus(person, filter.status),
    )
    .sort(compare(filter.sort));
  const entry = (person: Person) => ({
    id: person.id,
    name: `${person.firstName} ${person.lastName}`,
    status: statusName(person.statusId, statuses),
    joined:
      person.joinedOn === null
        ? ({ kind: "unknown" } as const)
        : ({ kind: "year", year: person.joinedOn.slice(0, 4) } as const),
    mark: markOf(person, day),
    nickname:
      person.nickname === null
        ? ({ kind: "empty" } as const)
        : ({ kind: "text", text: person.nickname } as const),
    picture: textOrEmpty(pictures.get(person.id) ?? null),
    chargen: chargen.get(person.id) ?? [],
    birthday:
      person.nextBirthday === null
        ? ({ kind: "none" } as const)
        : person.nextBirthday === day
          ? ({ kind: "today" } as const)
          : ({ kind: "on", day: person.nextBirthday } as const),
  });
  if (filter.grouping === "none") {
    return [{ id: "all", heading: { kind: "none" }, people: shown.map(entry) }];
  }
  const known = new Set(statuses.map((status) => status.id));
  const groups: DirectoryGroup[] = statuses.map((status) => ({
    id: status.id,
    heading: {
      kind: "status",
      status: { kind: "named", name: status.displayName },
    },
    people: shown.filter((person) => person.statusId === status.id).map(entry),
  }));
  groups.push({
    id: "none",
    heading: { kind: "status", status: { kind: "none" } },
    people: shown
      .filter(
        (person) => person.statusId === null || !known.has(person.statusId),
      )
      .map(entry),
  });
  return groups.filter((group) => group.people.length > 0);
}

function hasStatus(person: Person, status: DirectoryFilter["status"]): boolean {
  switch (status.kind) {
    case "all":
      return true;
    case "one":
      return person.statusId === status.id;
  }
}

function inScope(person: Person, scope: DirectoryScope, day: string): boolean {
  const died = isOnOrBefore(person.diedAt, day);
  const left = isOnOrBefore(person.leftAt, day);
  switch (scope) {
    case "all":
      return true;
    case "died":
      return died;
    case "left":
      return left && !died;
    case "members":
      return !died && !left;
  }
}

function markOf(person: Person, day: string): PersonMark {
  if (person.diedAt !== null && isOnOrBefore(person.diedAt, day)) {
    return { kind: "died", on: person.diedAt };
  }
  if (person.leftAt !== null && isOnOrBefore(person.leftAt, day)) {
    return { kind: "left", on: person.leftAt };
  }
  return { kind: "none" };
}

function statusName(
  statusId: string | null,
  statuses: readonly MembershipStatus[],
): DirectoryGroup["people"][number]["status"] {
  const status = statuses.find((candidate) => candidate.id === statusId);
  return status === undefined
    ? { kind: "none" }
    : { kind: "named", name: status.displayName };
}

// The server sends people by last and first name already.
function compare(
  sort: DirectoryFilter["sort"],
): (a: Person, b: Person) => number {
  switch (sort) {
    case "lastName":
      return () => 0;
    case "firstName":
      return (a, b) =>
        `${a.firstName} ${a.lastName}`.localeCompare(
          `${b.firstName} ${b.lastName}`,
          "de",
        );
    case "joined":
      // Those without a first status change come last.
      return (a, b) =>
        (a.joinedOn ?? "9999").localeCompare(b.joinedOn ?? "9999");
  }
}

function isOnOrBefore(date: string | null, day: string): boolean {
  return date !== null && date <= day;
}

function today(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function textOrEmpty(
  value: string | null,
):
  | { readonly kind: "empty" }
  | { readonly kind: "text"; readonly text: string } {
  return value === null ? { kind: "empty" } : { kind: "text", text: value };
}
