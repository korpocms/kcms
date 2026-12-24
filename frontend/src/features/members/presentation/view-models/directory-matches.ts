import type {
  FoundMember,
  PersonDirectory,
} from "../../domain/public-api/members-facade";
import type { DirectoryScope } from "../views/directory-view";

type Person = PersonDirectory["people"][number];

/**
 * Which people of the directory a search of the people page shows: all
 * of the scope while the query searches for nothing, else those found,
 * by ID with what matched. widened says that the page shows people who
 * left or died although its scope shows only current people, as none of
 * those matched. hasGuesses says that any of them was found only because
 * the name is written or sounds alike (PRD 011).
 */
export type DirectoryMatches =
  | { readonly kind: "all" }
  | {
      readonly kind: "found";
      readonly byId: ReadonlyMap<string, FoundMember>;
      readonly widened: boolean;
      readonly hasGuesses: boolean;
    };

/**
 * The people a search shows on the people page on day, YYYY-MM-DD: the
 * hits within the filter's scope, or null hits for a query that searches
 * for nothing. Only when the scope shows the current people, none of
 * them is among the hits, and the hits hold people who left or died, the
 * page shows those instead (PRD 011, "The people page searches the
 * people it shows"); the server sends them only to callers who may view
 * members. Hits the directory does not hold are left out.
 */
export function directoryMatches(
  directory: PersonDirectory,
  hits: readonly FoundMember[] | null,
  filter: { readonly scopes: readonly DirectoryScope[] },
  day: string,
): DirectoryMatches {
  if (hits === null) {
    return { kind: "all" };
  }
  const people = new Map(directory.people.map((person) => [person.id, person]));
  const inThe = (scopes: readonly DirectoryScope[]) =>
    hits.filter((hit) => {
      const person = people.get(hit.id);
      return person !== undefined && inScope(person, scopes, day);
    });
  const inFilter = inThe(filter.scopes);
  const former = [...inThe(["left"]), ...inThe(["died"])];
  const onlyMembers =
    filter.scopes.length === 1 && filter.scopes[0] === "members";
  const widened = onlyMembers && inFilter.length === 0 && former.length > 0;
  const shown = widened ? former : inFilter;
  return {
    kind: "found",
    byId: new Map(shown.map((hit) => [hit.id, hit])),
    widened,
    hasGuesses: shown.some((hit) => hit.guessed),
  };
}

/**
 * Whether the person belongs to one of the scopes on day: members have
 * neither left nor died, left are those who left but are alive, died
 * those who died.
 */
export function inScope(
  person: Person,
  scopes: readonly DirectoryScope[],
  day: string,
): boolean {
  return scopes.includes(scopeOf(person, day));
}

/** The scope the person belongs to on day. */
export function scopeOf(person: Person, day: string): DirectoryScope {
  if (isOnOrBefore(person.diedAt, day)) {
    return "died";
  }
  return isOnOrBefore(person.leftAt, day) ? "left" : "members";
}

/** Whether a date YYYY-MM-DD is set and not after day; such dates compare as text. */
export function isOnOrBefore(date: string | null, day: string): boolean {
  return date !== null && date <= day;
}
