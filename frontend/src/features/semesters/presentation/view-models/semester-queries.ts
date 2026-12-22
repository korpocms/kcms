import { queryOptions } from "@tanstack/react-query";
import type { SemestersFacade } from "../../domain/public-api/semesters-facade";

/**
 * Every query of the feature starts with this key, so a change can
 * invalidate them all at once.
 */
export const SEMESTERS_QUERY_KEY = ["semesters"] as const;

export function semestersQuery(facade: SemestersFacade) {
  return queryOptions({
    queryKey: [...SEMESTERS_QUERY_KEY, "list"],
    queryFn: () => facade.semesters(),
  });
}

export function semesterQuery(facade: SemestersFacade, id: string) {
  return queryOptions({
    queryKey: [...SEMESTERS_QUERY_KEY, "semester", id],
    queryFn: () => facade.semester(id),
  });
}

export function positionsQuery(facade: SemestersFacade) {
  return queryOptions({
    queryKey: [...SEMESTERS_QUERY_KEY, "positions"],
    queryFn: () => facade.positions(),
  });
}

export function memberPositionsQuery(
  facade: SemestersFacade,
  memberId: string,
) {
  return queryOptions({
    queryKey: [...SEMESTERS_QUERY_KEY, "memberPositions", memberId],
    queryFn: () => facade.positionsOfMember(memberId),
  });
}

export function memberChoicesQuery(facade: SemestersFacade) {
  return queryOptions({
    queryKey: [...SEMESTERS_QUERY_KEY, "members"],
    queryFn: () => facade.members(),
  });
}
