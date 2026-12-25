import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
} from "@tanstack/react-query";
import type {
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
export function memberSearchQuery(
  facade: MembersFacade,
  criteria: MemberCriteria,
) {
  return infiniteQueryOptions({
    queryKey: [...MEMBERS_QUERY_KEY, "search", criteria],
    queryFn: ({ pageParam }) =>
      facade.searchMembers({
        ...criteria,
        offset: pageParam,
        limit: MEMBERS_PAGE_SIZE,
      }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.members.length, 0);
      return last.members.length > 0 && loaded < last.total
        ? loaded
        : undefined;
    },
    placeholderData: keepPreviousData,
  });
}

/** The most people one search of the people page shows. */
export const PEOPLE_SEARCH_LIMIT = 200;

/**
 * The people a search of the people page finds, in one request, as the
 * page shows every match at once. While a changed search loads, the page
 * keeps the people of the previous one.
 */
export function peopleSearchQuery(
  facade: MembersFacade,
  criteria: MemberCriteria,
) {
  return queryOptions({
    queryKey: [...MEMBERS_QUERY_KEY, "people", criteria],
    queryFn: () =>
      facade.searchMembers({
        ...criteria,
        offset: 0,
        limit: PEOPLE_SEARCH_LIMIT,
      }),
    placeholderData: keepPreviousData,
  });
}

export function statusChangesQuery(
  facade: MembersFacade,
  from: string,
  to: string,
) {
  return queryOptions({
    queryKey: [...MEMBERS_QUERY_KEY, "statusChanges", from, to],
    queryFn: () => facade.statusChanges(from, to),
  });
}

export function directoryQuery(facade: MembersFacade) {
  return queryOptions({
    queryKey: [...MEMBERS_QUERY_KEY, "directory"],
    queryFn: () => facade.directory(),
  });
}

export function photoQuery(
  facade: MembersFacade,
  memberId: string,
  variant: MemberPhotoVariant,
) {
  return queryOptions({
    queryKey: [...MEMBERS_QUERY_KEY, "photo", memberId, variant],
    queryFn: () => facade.photo(memberId, variant),
  });
}

export function memberQuery(facade: MembersFacade, id: string) {
  return queryOptions({
    queryKey: [...MEMBERS_QUERY_KEY, "member", id],
    queryFn: () => facade.member(id),
  });
}

export function profileQuery(facade: MembersFacade, id: string | null) {
  return queryOptions({
    queryKey: [...MEMBERS_QUERY_KEY, "profile", id],
    queryFn: () => facade.profile(id),
  });
}

export function memberFieldsQuery(facade: MembersFacade, id: string) {
  return queryOptions({
    queryKey: [...MEMBERS_QUERY_KEY, "fields", id],
    queryFn: () => facade.memberFields(id),
  });
}

export function statusesQuery(facade: MembersFacade) {
  return queryOptions({
    queryKey: [...MEMBERS_QUERY_KEY, "statuses"],
    queryFn: () => facade.statuses(),
  });
}

export function accountChoicesQuery(facade: MembersFacade) {
  return queryOptions({
    queryKey: [...MEMBERS_QUERY_KEY, "accounts"],
    queryFn: () => facade.accountChoices(),
  });
}
