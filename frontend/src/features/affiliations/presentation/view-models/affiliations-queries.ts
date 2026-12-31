import { defineRead } from "../../../../core/query/public-api/read";
import type { AffiliationsFacade } from "../../domain/public-api/affiliations-facade";

/** Every read of the feature starts with this key. */
export const AFFILIATIONS_QUERY_KEY = ["affiliations"] as const;

export function profileRead(facade: AffiliationsFacade, memberId: string) {
  return defineRead({
    key: [...AFFILIATIONS_QUERY_KEY, "profile", memberId],
    run: (signal) => facade.profile(memberId, signal),
  });
}

export function choicesRead(facade: AffiliationsFacade) {
  return defineRead({
    key: [...AFFILIATIONS_QUERY_KEY, "choices"],
    run: (signal) => facade.choices(signal),
  });
}

export function membersRead(
  facade: AffiliationsFacade,
  organizationId: string,
) {
  return defineRead({
    key: [...AFFILIATIONS_QUERY_KEY, "members", organizationId],
    run: (signal) => facade.membersOf(organizationId, signal),
  });
}
