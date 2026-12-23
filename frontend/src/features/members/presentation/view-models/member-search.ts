import {
  type Criteria,
  criteriaFor,
  defaultSort,
  type ParsedQuery,
  withKeyword,
  withSort,
} from "../../../../core/search-query/public-api/search-query";
import type { MemberSearch } from "../../domain/public-api/members-facade";

/** A member search without its page. */
export type MemberCriteria = Omit<MemberSearch, "offset" | "limit">;

/**
 * What the status menu shows for a query: every status, members without
 * one, one status by ID, or custom for a status filter the menu cannot
 * show, such as -status:Fux or two statuses (PRD 011, "Filter controls
 * write the query").
 */
export type StatusChoice =
  | { readonly kind: "all" }
  | { readonly kind: "none" }
  | { readonly kind: "status"; readonly id: string }
  | { readonly kind: "custom" };

/** What the sort menu shows for a query; custom for a sort it lacks. */
export type SortChoice = "name" | "status" | "custom";

/** A status the menu offers: its ID and the name the query writes. */
export type StatusName = { readonly id: string; readonly displayName: string };

/** Criteria for a disabled search when no member can match. */
export const NO_ONE: MemberCriteria = {
  words: [],
  phrases: [],
  excluded: [],
  statuses: { names: [], none: false, negated: false },
  sort: { field: "name", direction: "asc" },
};

/** The canonical value of status:keiner in the criteria. */
const NO_STATUS = "none";

const EMPTY_CRITERIA: Criteria = {
  words: [],
  phrases: [],
  excluded: [],
  filters: [],
  dates: [],
};

/**
 * The request of v1/members.search for a query of the member list, or
 * null when no member can match, such as status:Fux -status:Fux. The
 * view allows no OR, so the query has one group at most. Without sort:
 * the list is sorted by name, also with words (PRD 011, "Results can be
 * sorted").
 */
export function memberCriteriaOf(query: ParsedQuery): MemberCriteria | null {
  const criteria = criteriaFor(query, "member")[0] ?? EMPTY_CRITERIA;
  const statuses = statusFilterOf(
    criteria.filters.filter((filter) => filter.name === "status"),
  );
  if (statuses === null) {
    return null;
  }
  const sort = criteria.sort ?? defaultSort("member");
  return {
    words: criteria.words,
    phrases: criteria.phrases,
    excluded: criteria.excluded,
    statuses,
    sort: {
      field: sort.field === "status" ? "status" : "name",
      direction: sort.direction,
    },
  };
}

/** Whether the criteria search for something, not every member. */
export function narrowsMembers(criteria: MemberCriteria): boolean {
  return (
    criteria.words.length > 0 ||
    criteria.phrases.length > 0 ||
    criteria.excluded.length > 0 ||
    criteria.statuses.names.length > 0 ||
    criteria.statuses.none
  );
}

type StatusSet = { readonly names: readonly string[]; readonly none: boolean };

/**
 * The one status filter of the API for the status filters of a query.
 * Values of one filter mean OR; filters together mean AND, so a
 * negated filter takes its statuses from the others. With only negated
 * filters, the request excludes them all. null when nothing remains.
 */
function statusFilterOf(
  filters: readonly Criteria["filters"][number][],
): MemberCriteria["statuses"] | null {
  const included = filters.filter((filter) => !filter.negated);
  const excluded = filters
    .filter((filter) => filter.negated)
    .map((filter) => setOf(filter.values));
  const excludedNames = excluded.flatMap((set) => set.names);
  const excludesNone = excluded.some((set) => set.none);
  if (included.length === 0) {
    return excluded.length === 0
      ? { names: [], none: false, negated: false }
      : { names: unique(excludedNames), none: excludesNone, negated: true };
  }
  const kept = included
    .map((filter) => setOf(filter.values))
    .reduce((all, set) => ({
      names: all.names.filter((name) => containsName(set.names, name)),
      none: all.none && set.none,
    }));
  const names = unique(kept.names).filter(
    (name) => !containsName(excludedNames, name),
  );
  const none = kept.none && !excludesNone;
  return names.length === 0 && !none ? null : { names, none, negated: false };
}

function setOf(values: readonly string[]): StatusSet {
  return {
    names: values.filter((value) => value !== NO_STATUS),
    none: values.includes(NO_STATUS),
  };
}

function unique(names: readonly string[]): readonly string[] {
  return names.filter(
    (name, index) => !containsName(names.slice(0, index), name),
  );
}

/** Whether names hold the name, ignoring case and accents as the server does. */
function containsName(names: readonly string[], name: string): boolean {
  return names.some((candidate) => folded(candidate) === folded(name));
}

function folded(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ß/gu, "ss")
    .toLowerCase();
}

/**
 * What the status menu shows for a query: all without status:, none for
 * status:keiner, the status a single status:Name names, and custom for
 * anything else, also for a name no status has.
 */
export function statusChoiceOf(
  query: ParsedQuery,
  statuses: readonly StatusName[],
): StatusChoice {
  const criteria = criteriaFor(query, "member")[0] ?? EMPTY_CRITERIA;
  const filters = criteria.filters.filter((filter) => filter.name === "status");
  if (filters.length === 0) {
    return { kind: "all" };
  }
  const [filter] = filters;
  const [value] = filter?.values ?? [];
  if (
    filters.length > 1 ||
    filter === undefined ||
    filter.negated ||
    filter.values.length !== 1 ||
    value === undefined
  ) {
    return { kind: "custom" };
  }
  if (value === NO_STATUS) {
    return { kind: "none" };
  }
  const status = statuses.find(
    (candidate) => folded(candidate.displayName) === folded(value),
  );
  return status === undefined
    ? { kind: "custom" }
    : { kind: "status", id: status.id };
}

/**
 * The query with the status the menu chose: status: removed for every
 * status, status:keiner for none, status:Name for one status. The rest
 * of the query stays as typed.
 */
export function withStatusChoice(
  text: string,
  choice:
    | { readonly kind: "all" }
    | { readonly kind: "none" }
    | { readonly kind: "status"; readonly name: string },
): string {
  switch (choice.kind) {
    case "all":
      return withKeyword(text, "status", null);
    case "none":
      return withKeyword(text, "status", [NO_STATUS]);
    case "status":
      return withKeyword(text, "status", [choice.name]);
  }
}

/**
 * What the sort menu shows: name for no sort: or A to Z by name, status
 * for sort:status, and custom for any other sort, such as sort:name-ab.
 */
export function sortChoiceOf(query: ParsedQuery): SortChoice {
  const sort = criteriaFor(query, "member")[0]?.sort;
  if (sort === undefined) {
    return "name";
  }
  if (sort.direction !== "asc") {
    return "custom";
  }
  switch (sort.field) {
    case "name":
      return "name";
    case "status":
      return "status";
    default:
      return "custom";
  }
}

/**
 * The query with the sort the menu chose. The default, by name, is not
 * written (PRD 011, "Filter controls write the query").
 */
export function withSortChoice(text: string, sort: "name" | "status"): string {
  switch (sort) {
    case "name":
      return withSort(text, null);
    case "status":
      return withSort(text, { field: "status", direction: "asc" });
  }
}

/** The query without the keywords of the filter menu, for its reset. */
export function withoutFilters(text: string): string {
  return withSort(withKeyword(text, "status", null), null);
}
