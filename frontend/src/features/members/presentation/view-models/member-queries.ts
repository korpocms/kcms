import {
  definePagedRead,
  defineRead,
} from "../../../../core/query/public-api/read";
import type {
  FoundMembers,
  MemberPhotoVariant,
  MembersFacade,
} from "../../domain/public-api/members-facade";
import type { MemberCriteria } from "./member-search";

/**
 * Every query of the feature starts with this key, so a change can
 * invalidate them all at once.
 */
export const MEMBERS_QUERY_KEY = ["members"] as const;

/** How many members one page of the member list holds. */
export const MEMBERS_PAGE_SIZE = 100;

/**
 * The members a search of the member list finds, page by page. While a
 * changed search loads, the list keeps the members of the previous one.
 */
export function memberSearchRead(
  facade: MembersFacade,
  criteria: MemberCriteria,
) {
  return definePagedRead({
    key: [...MEMBERS_QUERY_KEY, "search", criteria],
    run: (offset, signal) =>
      facade.searchMembers(
        { ...criteria, offset, limit: MEMBERS_PAGE_SIZE },
        signal,
      ),
    first: 0,
    next: (_last, pages) => nextOffset(pages),
    keepsPrevious: true,
  });
}

/** Where the page after the given ones starts, or null after the last. */
export function nextOffset(pages: readonly FoundMembers[]): number | null {
  const last = pages.at(-1);
  const loaded = pages.reduce((sum, page) => sum + page.members.length, 0);
  return last !== undefined && last.members.length > 0 && loaded < last.total
    ? loaded
    : null;
}

/** The most people one search of the people page shows. */
export const PEOPLE_SEARCH_LIMIT = 200;

/**
 * The people a search of the people page finds, in one request, as the
 * page shows every match at once. While a changed search loads, the page
 * keeps the people of the previous one.
 */
export function peopleSearchRead(
  facade: MembersFacade,
  criteria: MemberCriteria,
) {
  return defineRead({
    key: [...MEMBERS_QUERY_KEY, "people", criteria],
    run: (signal) =>
      facade.searchMembers(
        { ...criteria, offset: 0, limit: PEOPLE_SEARCH_LIMIT },
        signal,
      ),
    keepsPrevious: true,
  });
}

export function statusChangesRead(
  facade: MembersFacade,
  from: string,
  to: string,
) {
  return defineRead({
    key: [...MEMBERS_QUERY_KEY, "statusChanges", from, to],
    run: (signal) => facade.statusChanges(from, to, signal),
  });
}

export function directoryRead(facade: MembersFacade) {
  return defineRead({
    key: [...MEMBERS_QUERY_KEY, "directory"],
    run: (signal) => facade.directory(signal),
  });
}

export function tasksRead(facade: MembersFacade) {
  return defineRead({
    key: [...MEMBERS_QUERY_KEY, "tasks"],
    run: (signal) => facade.tasks(signal),
  });
}

export function photoRead(
  facade: MembersFacade,
  memberId: string,
  variant: MemberPhotoVariant,
) {
  return defineRead({
    key: [...MEMBERS_QUERY_KEY, "photo", memberId, variant],
    run: (signal) => facade.photo(memberId, variant, signal),
  });
}

export function memberRead(facade: MembersFacade, id: string) {
  return defineRead({
    key: [...MEMBERS_QUERY_KEY, "member", id],
    run: (signal) => facade.member(id, signal),
  });
}

export function profileRead(facade: MembersFacade, id: string | null) {
  return defineRead({
    key: [...MEMBERS_QUERY_KEY, "profile", id],
    run: (signal) => facade.profile(id, signal),
  });
}

export function memberFieldsRead(facade: MembersFacade, id: string) {
  return defineRead({
    key: [...MEMBERS_QUERY_KEY, "fields", id],
    run: (signal) => facade.memberFields(id, signal),
  });
}

export function statusesRead(facade: MembersFacade) {
  return defineRead({
    key: [...MEMBERS_QUERY_KEY, "statuses"],
    run: (signal) => facade.statuses(signal),
  });
}

export function accountChoicesRead(facade: MembersFacade) {
  return defineRead({
    key: [...MEMBERS_QUERY_KEY, "accounts"],
    run: (signal) => facade.accountChoices(signal),
  });
}
