import { useState } from "react";
import {
  latestData,
  type ReadState,
} from "../../../../core/query/public-api/read";
import { useRead, useReads } from "../../../../core/query/public-api/use-read";
import { useQuerySearch } from "../../../../core/search-query/public-api/query-search";
import {
  hasKeyword,
  type ParsedQuery,
  withKeyword,
  withSort,
} from "../../../../core/search-query/public-api/search-query";
import type {
  FoundMember,
  FoundMembers,
  MembersFacade,
  MembershipStatus,
  PersonDirectory,
} from "../../domain/public-api/members-facade";
import type {
  DirectoryFilter,
  DirectoryGroup,
  DirectoryResult,
  DirectoryScope,
  DirectoryState,
  PersonMark,
  PersonMatch,
} from "../views/directory-view";
import {
  type DirectoryMatches,
  directoryMatches,
  inScope,
  isOnOrBefore,
} from "./directory-matches";
import {
  directoryRead,
  peopleSearchRead,
  photoRead,
  profileRead,
} from "./member-queries";
import { memberCriteriaOf, narrowsMembers } from "./member-search";
import type { QueryChange } from "./use-members-view-model";

/** Which people the grid shows and how it groups them. */
type Settings = Pick<DirectoryFilter, "scopes">;

const DEFAULT_SETTINGS: Settings = { scopes: ["members"] };

/** The orders of the sort menu, by last name first, the default. */
const DIRECTORY_SORTS = [
  { id: "lastName", sort: { field: "name", direction: "asc" } },
  { id: "firstName", sort: { field: "first-name", direction: "asc" } },
  { id: "joined", sort: { field: "joined", direction: "asc" } },
] as const;

type Person = PersonDirectory["people"][number];

/**
 * What the people page takes from its address: the query with the
 * action that changes it, and the address of a query in the global
 * search.
 */
export type DirectoryAddress = {
  readonly query: string;
  readonly onQueryChange: (query: string, change: QueryChange) => void;
  readonly globalSearchHref: (query: string) => string;
};

/**
 * The people of the association as a grid for every logged-in user: by
 * default those who have neither left nor died, grouped by status in the
 * statuses' order and sorted by last name. Those who left or died can be
 * shown only when the server included them. The query in the address
 * searches the people by name and Biername once typing pauses (PRD 011,
 * "The people page searches the people it shows"); the status and sort
 * menus, the grouping, and the order read their choice from the query and
 * write it there, while the scope stays a setting of the page.
 */
export function useDirectoryViewModel(
  facade: MembersFacade,
  chargen: ReadonlyMap<string, readonly string[]>,
  address: DirectoryAddress,
) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const directory = useRead(directoryRead(facade));
  const people = latestData(directory);
  const day = today();
  // A status the menu can show is a tag, not text (ADR 049). The page
  // offers no option for people without a status, so status:keiner stays
  // custom.
  const query = useQuerySearch<never>({
    view: "people",
    text: address.query,
    onText: address.onQueryChange,
    // An order the sort menu shows is its tag, not text.
    tagged: (parsed) => (hasKeyword(parsed, "sort") ? ["sort"] : []),
    filters: [
      {
        keyword: "status",
        offers: "every",
        values: (people === undefined
          ? []
          : statusesOf(people, settings.scopes, day)
        ).map((status) => ({
          id: status.id,
          value: status.name,
          label: status.name,
          count: status.count,
        })),
      },
    ],
  });
  const filter: DirectoryFilter = {
    ...settings,
    sort: directorySortOf(query.parsed),
    grouping: query.groupSection.selectedId === "none" ? "none" : "status",
  };
  const criteria = memberCriteriaOf(query.settled);
  const isInvalid = query.settled.problems.length > 0;
  const own = latestData(useRead(profileRead(facade, null)));
  const ownId = own?.kind === "found" ? own.profile.id : null;
  const search = useRead(
    !isInvalid && criteria !== null && narrowsMembers(criteria)
      ? peopleSearchRead(facade, criteria)
      : null,
  );
  // ponytail: one request per photo; a list endpoint or /media/ when lists grow large.
  const withPhoto = (people?.people ?? []).filter((person) => person.hasPhoto);
  // Leaving the page cancels those that are still waiting.
  const photos = useReads(
    withPhoto.map((person) => photoRead(facade, person.id, "square")),
  );
  const pictures = new Map(
    withPhoto.map((person, index) => {
      const photo = photos[index];
      return [
        person.id,
        photo === undefined ? null : (latestData(photo) ?? null),
      ];
    }),
  );
  const found = foundHits(isInvalid, criteria, search);
  const state: DirectoryState = {
    search: {
      query: query.search.query,
      marks: query.search.marks,
      problems: query.search.problems,
      completions: query.search.completions,
    },
    suggestions: query.search.suggestions,
    statusSections: people === undefined ? [] : query.sections,
    filter,
    sortSection: query.sortSection(DIRECTORY_SORTS),
    groupSection: query.groupSection,
    described: describedOf(filter.scopes),
    former: people?.includesFormer === true ? "offered" : "hidden",
    list: listState(),
  };

  function listState(): DirectoryState["list"] {
    if (
      directory.kind === "idle" ||
      directory.kind === "loading" ||
      found.kind === "loading"
    ) {
      return { kind: "loading" };
    }
    if (directory.kind === "failed" || found.kind === "failed") {
      return { kind: "failed" };
    }
    return loadedList(
      directory.data,
      filter,
      found,
      day,
      pictures,
      chargen,
      ownId,
      address.globalSearchHref(query.text),
    );
  }

  return {
    state,
    onQueryChange: query.search.onQueryChange,
    onQueryCommit: query.search.onCommit,
    onFilterChange: (next: DirectoryFilter) => {
      setSettings({ scopes: next.scopes });
    },
    onFilterReset: () => {
      setSettings(DEFAULT_SETTINGS);
      query.write(withKeyword(withSort(query.text, null), "status", null));
    },
  };
}

/** The order of the menu that the query's sort: names. */
function directorySortOf(query: ParsedQuery): DirectoryFilter["sort"] {
  // ponytail: a direction such as sort:vorname-ab is ignored; give the
  // filter a direction once someone asks for one.
  switch (query.sort?.field) {
    case "first-name":
      return "firstName";
    case "joined":
      return "joined";
    default:
      return "lastName";
  }
}

/**
 * The hits of the settled query: none while it searches for nothing,
 * invalid while it has problems, no one when no member can match, else
 * those the server found. A changed search keeps the hits of the
 * previous one while it loads.
 */
type FoundHits =
  | { readonly kind: "all" }
  | { readonly kind: "invalid" }
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "hits"; readonly hits: readonly FoundMember[] };

function foundHits(
  isInvalid: boolean,
  criteria: ReturnType<typeof memberCriteriaOf>,
  search: ReadState<FoundMembers>,
): FoundHits {
  if (isInvalid) {
    return { kind: "invalid" };
  }
  if (criteria === null) {
    return { kind: "hits", hits: [] };
  }
  if (!narrowsMembers(criteria)) {
    return { kind: "all" };
  }
  switch (search.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return search.previous === undefined
        ? { kind: "failed" }
        : { kind: "hits", hits: search.previous.members };
    case "loaded":
      return { kind: "hits", hits: search.data.members };
  }
}

function loadedList(
  directory: PersonDirectory,
  filter: DirectoryFilter,
  found: Exclude<FoundHits, { kind: "loading" } | { kind: "failed" }>,
  day: string,
  pictures: ReadonlyMap<string, string | null>,
  chargen: ReadonlyMap<string, readonly string[]>,
  ownId: string | null,
  globalSearchHref: string,
): DirectoryState["list"] {
  const matches = directoryMatches(
    directory,
    found.kind === "hits" ? found.hits : null,
    filter,
    day,
  );
  const groups = directoryGroups(
    directory,
    filter,
    day,
    pictures,
    chargen,
    found.kind === "invalid" ? NOTHING : matches,
    ownId,
  );
  return {
    kind: "loaded",
    scopes: scopesOf(directory, day),
    groups,
    result:
      found.kind === "invalid"
        ? { kind: "invalid" }
        : resultOf(matches, groups, globalSearchHref),
  };
}

/** Matches that show no one, for a query that cannot run. */
const NOTHING: DirectoryMatches = {
  kind: "found",
  byId: new Map(),
  widened: false,
  hasGuesses: false,
};

function resultOf(
  matches: DirectoryMatches,
  groups: readonly DirectoryGroup[],
  globalSearchHref: string,
): DirectoryResult {
  switch (matches.kind) {
    case "all":
      return { kind: "all" };
    case "found":
      return {
        kind: "found",
        count: groups.reduce((sum, group) => sum + group.people.length, 0),
        globalSearchHref,
        shown: matches.widened ? "widened" : "scope",
        guesses: matches.hasGuesses ? "some" : "none",
      };
  }
}

/** Which people the scopes show, as the page describes them. */
function describedOf(
  scopes: readonly DirectoryScope[],
): DirectoryState["described"] {
  const [only] = scopes;
  if (scopes.length === 1 && only !== undefined) {
    return only;
  }
  return scopes.length === 3 ? "everyone" : "several";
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
    ? ["members", "left", "died"]
    : ["members"];
  return offered.map((scope) => ({
    scope,
    count: directory.people.filter((person) => inScope(person, [scope], day))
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
  scopes: readonly DirectoryScope[],
  day: string,
): readonly {
  readonly id: string;
  readonly name: string;
  readonly count: number;
}[] {
  const inThisScope = directory.people.filter((person) =>
    inScope(person, scopes, day),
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
 * The groups the filter shows, each sorted as the filter says, with only
 * the people the search matched. Grouped by status, the groups follow
 * the statuses' order, those without a known status last, and empty
 * groups are left out. A widened search groups those who left before
 * those who died. The person of ownId, the signed-in member, is marked
 * as such.
 */
export function directoryGroups(
  directory: PersonDirectory,
  filter: DirectoryFilter,
  day: string,
  pictures: ReadonlyMap<string, string | null>,
  chargen: ReadonlyMap<string, readonly string[]>,
  matches: DirectoryMatches,
  ownId: string | null,
): readonly DirectoryGroup[] {
  const statuses = directory.statuses;
  const shown = directory.people
    .filter((person) => isShown(person, matches, filter.scopes, day))
    .sort(compare(filter.sort));
  const entry = (person: Person) => ({
    id: person.id,
    name: `${person.firstName} ${person.lastName}`,
    status: statusName(person.statusId, statuses),
    joined:
      person.joinedOn === null
        ? ({ kind: "unknown" } as const)
        : ({ kind: "year", year: person.joinedOn.slice(0, 4) } as const),
    mark: markOf(person, day, ownId),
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
    match: matchOf(person, matches),
  });
  if (matches.kind === "found" && matches.widened) {
    const formerGroups: DirectoryGroup[] = (["left", "died"] as const).map(
      (former) => ({
        id: former,
        heading: { kind: "former", former },
        people: shown
          .filter((person) => inScope(person, [former], day))
          .map(entry),
      }),
    );
    return formerGroups.filter((group) => group.people.length > 0);
  }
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

// Without a search the scope decides; a search has applied it already.
function isShown(
  person: Person,
  matches: DirectoryMatches,
  scopes: readonly DirectoryScope[],
  day: string,
): boolean {
  switch (matches.kind) {
    case "all":
      return inScope(person, scopes, day);
    case "found":
      return matches.byId.has(person.id);
  }
}

// The name is matched as "First Last", like the entry shows it.
function matchOf(person: Person, matches: DirectoryMatches): PersonMatch {
  const hit =
    matches.kind === "found" ? matches.byId.get(person.id) : undefined;
  return hit === undefined
    ? { kind: "none" }
    : {
        kind: "found",
        name: hit.highlights,
        nickname: hit.nicknameHighlights,
        isGuess: hit.guessed,
      };
}

function markOf(person: Person, day: string, ownId: string | null): PersonMark {
  if (person.diedAt !== null && isOnOrBefore(person.diedAt, day)) {
    return { kind: "died", on: person.diedAt };
  }
  if (person.leftAt !== null && isOnOrBefore(person.leftAt, day)) {
    return { kind: "left", on: person.leftAt };
  }
  return person.id === ownId ? { kind: "own" } : { kind: "none" };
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
