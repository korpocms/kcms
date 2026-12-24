import {
  type Criteria,
  criteriaFor,
  type CriteriaFilterName,
  defaultSort,
  type ParsedQuery,
  type SortDirection,
  withKeyword,
  withSort,
} from "../../../../core/search-query/public-api/search-query";
import type {
  AssignmentSearch,
  FoundAssignment,
  NameFilter,
} from "../../domain/public-api/semesters-facade";
import type { ChargenRow } from "../views/chargen-view";

/** An assignment search without its page. */
export type AssignmentCriteria = Omit<AssignmentSearch, "offset" | "limit">;

/**
 * What the type menu shows for a query: Chargen and Ämter, only Chargen
 * (typ:charge), only Ämter (typ:amt), or custom for a type filter the
 * menu cannot show, such as -typ:amt or two types.
 */
export type TypeChoice = "both" | "charge" | "office" | "custom";

/**
 * What the discharged menu shows for a query: any assignment, discharged
 * Chargen (dechargiert:ja), Chargen not discharged (dechargiert:nein), or
 * custom for a filter the menu cannot show, such as -dechargiert:ja.
 */
export type DischargedChoice = "any" | "yes" | "no" | "custom";

/** The columns the table can be sorted by. */
export type AssignmentSortField = "semester" | "position" | "member";

/** The sort of the table: a column and its direction. */
export type AssignmentSort = {
  readonly field: AssignmentSortField;
  readonly direction: SortDirection;
};

type AssignmentKind = "charge" | "office";

const EMPTY_CRITERIA: Criteria = {
  words: [],
  phrases: [],
  excluded: [],
  filters: [],
  dates: [],
};

/**
 * The request of v1/semesters.assignments.search for a query of the
 * Chargen table, or null when no assignment can match, such as
 * dechargiert:ja -dechargiert:ja. The view allows no OR, so the query
 * has one group at most. Without sort: the table shows the newest
 * semester first, also with words (PRD 011, "Results can be sorted").
 */
export function assignmentCriteriaOf(
  query: ParsedQuery,
): AssignmentCriteria | null {
  const kinds = query.kinds.filter(
    (kind): kind is AssignmentKind => kind === "charge" || kind === "office",
  );
  const [kind] = kinds;
  if (kind === undefined) {
    return null;
  }
  const criteria = criteriaFor(query, kind)[0] ?? EMPTY_CRITERIA;
  const discharged = dischargedOf(
    criteria.filters.filter((filter) => filter.name === "discharged"),
  );
  if (discharged === "impossible") {
    return null;
  }
  return {
    words: criteria.words,
    phrases: criteria.phrases,
    excluded: criteria.excluded,
    members: namesOf(criteria, "member"),
    semesters: namesOf(criteria, "semester"),
    positions: namesOf(criteria, "position"),
    kinds,
    discharged,
    starts: criteria.dates
      .filter((date) => date.field === "start")
      .map((date) => ({
        ...(date.from === undefined ? {} : { from: date.from }),
        ...(date.to === undefined ? {} : { to: date.to }),
      })),
    sort: sortOf(criteria.sort ?? defaultSort(kind)),
  };
}

function namesOf(criteria: Criteria, name: CriteriaFilterName): NameFilter[] {
  return criteria.filters
    .filter((filter) => filter.name === name)
    .map((filter) => ({ values: filter.values, negated: filter.negated }));
}

/**
 * The one discharged filter of the API for those of a query. Values of
 * one filter mean OR, filters together AND, a negated one excludes its
 * values: null when both answers remain, impossible when none does.
 */
function dischargedOf(
  filters: readonly Criteria["filters"][number][],
): boolean | null | "impossible" {
  let remaining = ["yes", "no"];
  for (const filter of filters) {
    remaining = remaining.filter(
      (answer) => filter.values.includes(answer) !== filter.negated,
    );
  }
  const [answer] = remaining;
  if (answer === undefined) {
    return "impossible";
  }
  return remaining.length > 1 ? null : answer === "yes";
}

function sortOf(sort: {
  readonly field: string;
  readonly direction: SortDirection;
}): AssignmentSort {
  switch (sort.field) {
    case "semester":
    case "position":
    case "member":
      return { field: sort.field, direction: sort.direction };
    default:
      return { field: "semester", direction: "desc" };
  }
}

/** Whether the criteria search for something, not every assignment. */
export function narrowsAssignments(criteria: AssignmentCriteria): boolean {
  return (
    criteria.words.length > 0 ||
    criteria.phrases.length > 0 ||
    criteria.excluded.length > 0 ||
    criteria.members.length > 0 ||
    criteria.semesters.length > 0 ||
    criteria.positions.length > 0 ||
    criteria.kinds.length === 1 ||
    criteria.discharged !== null ||
    criteria.starts.length > 0
  );
}

/**
 * What the type menu shows: both without typ: or for typ:position,
 * charge for typ:charge, office for typ:amt, and custom for anything
 * else.
 */
export function typeChoiceOf(query: ParsedQuery): TypeChoice {
  const types = query.tokens.flatMap((token) =>
    token.type === "keyword" && token.keyword === "type" ? [token] : [],
  );
  const [type] = types;
  if (type === undefined) {
    return "both";
  }
  if (types.length > 1 || type.negated) {
    return "custom";
  }
  switch (type.value.toLowerCase()) {
    case "position":
      return "both";
    case "charge":
      return "charge";
    case "amt":
    case "office":
      return "office";
    default:
      return "custom";
  }
}

/**
 * The query with the type the menu chose: typ: removed for both,
 * typ:charge or typ:amt otherwise. Ämter cannot be discharged, so
 * choosing them removes dechargiert:.
 */
export function withTypeChoice(
  text: string,
  choice: Exclude<TypeChoice, "custom">,
): string {
  switch (choice) {
    case "both":
      return withKeyword(text, "type", null);
    case "charge":
      return withKeyword(text, "type", ["charge"]);
    case "office":
      return withKeyword(withKeyword(text, "discharged", null), "type", [
        "office",
      ]);
  }
}

/**
 * What the discharged menu shows: any without dechargiert:, yes or no
 * for one dechargiert:ja or dechargiert:nein, and custom for anything
 * else.
 */
export function dischargedChoiceOf(query: ParsedQuery): DischargedChoice {
  const filters = (query.groups[0]?.filters ?? []).filter(
    (filter) => filter.keyword === "discharged",
  );
  const [filter] = filters;
  if (filter === undefined) {
    return "any";
  }
  const [value] = filter.values;
  if (filters.length > 1 || filter.negated || filter.values.length !== 1) {
    return "custom";
  }
  switch (value) {
    case "yes":
      return "yes";
    case "no":
      return "no";
    default:
      return "custom";
  }
}

/**
 * The query with the answer the menu chose: dechargiert: removed for
 * any, dechargiert:ja or dechargiert:nein otherwise. Only Chargen are
 * discharged, so an answer replaces typ:amt.
 */
export function withDischargedChoice(
  query: ParsedQuery,
  choice: Exclude<DischargedChoice, "custom">,
): string {
  switch (choice) {
    case "any":
      return withKeyword(query.text, "discharged", null);
    case "yes":
    case "no": {
      const text =
        typeChoiceOf(query) === "office"
          ? withKeyword(query.text, "type", null)
          : query.text;
      return withKeyword(text, "discharged", [choice]);
    }
  }
}

/**
 * The sort the table shows: that of the query, or the newest semester
 * first.
 */
export function assignmentSortOf(query: ParsedQuery): AssignmentSort {
  return sortOf(query.sort ?? defaultSort("charge"));
}

/**
 * The query with the sort a column header chose. The default, newest
 * semester first, is not written.
 */
export function withAssignmentSort(text: string, sort: AssignmentSort): string {
  const isDefault = sort.field === "semester" && sort.direction === "desc";
  return withSort(text, isDefault ? null : sort);
}

/** The query without the keywords of the filter menu, for its reset. */
export function withoutFilters(text: string): string {
  return withKeyword(withKeyword(text, "type", null), "discharged", null);
}

/** A row's ID: who held which position in which semester. */
export function rowIdOf(assignment: FoundAssignment): string {
  return `${assignment.semesterId}|${assignment.positionId}|${assignment.memberId}`;
}

/**
 * A row of the table for an assignment found, with the parts of each
 * name that matched, in the guess look when the names only resemble the
 * words.
 */
export function chargenRowOf(assignment: FoundAssignment): ChargenRow {
  const highlights = assignment.highlights;
  return {
    id: rowIdOf(assignment),
    look: assignment.guessed ? "guess" : "match",
    semester: {
      name: assignment.semesterName,
      highlights: highlights.semesterName,
    },
    position: {
      name: assignment.positionName,
      abbreviation:
        assignment.abbreviation === null
          ? { kind: "none" }
          : { kind: "abbreviation", text: assignment.abbreviation },
      highlights: highlights.positionName,
    },
    member:
      assignment.memberName === ""
        ? { kind: "unknown" }
        : {
            kind: "known",
            id: assignment.memberId,
            name: assignment.memberName,
            highlights: highlights.memberName,
          },
    discharged: !assignment.isCharge
      ? "office"
      : assignment.isDischarged
        ? "yes"
        : "no",
  };
}
