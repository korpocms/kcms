import { queryOptions } from "@tanstack/react-query";
import type { BierfamilieFacade } from "../../domain/public-api/bierfamilie-facade";

/**
 * Every query of the feature starts with this key: a new Leibbursch
 * changes the section of the Leibbursch too, so a save invalidates them
 * all.
 */
export const BIERFAMILIE_QUERY_KEY = ["bierfamilie"] as const;

/** The section and the Werdegang entries of a profile share this query. */
export function profileQuery(facade: BierfamilieFacade, memberId: string) {
  return queryOptions({
    queryKey: [...BIERFAMILIE_QUERY_KEY, "profile", memberId],
    queryFn: () => facade.profile(memberId),
  });
}

export function linksQuery(
  facade: BierfamilieFacade,
  from: string,
  to: string,
) {
  return queryOptions({
    queryKey: [...BIERFAMILIE_QUERY_KEY, "links", from, to],
    queryFn: () => facade.links(from, to),
  });
}

export function choicesQuery(facade: BierfamilieFacade) {
  return queryOptions({
    queryKey: [...BIERFAMILIE_QUERY_KEY, "choices"],
    queryFn: () => facade.choices(),
  });
}
