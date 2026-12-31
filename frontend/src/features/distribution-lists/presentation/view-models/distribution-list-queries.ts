import { defineRead } from "../../../../core/query/public-api/read";
import type { DistributionListsFacade } from "../../domain/public-api/distribution-lists-facade";

/**
 * Every read of Verteiler starts with this key, so a change can invalidate
 * them all at once.
 */
export const DISTRIBUTION_LISTS_KEY = ["distribution-lists"] as const;

export const listsRead = (facade: Pick<DistributionListsFacade, "lists">) =>
  defineRead({
    key: [...DISTRIBUTION_LISTS_KEY, "list"],
    run: (signal) => facade.lists(signal),
  });

export const profileRead = (
  facade: Pick<DistributionListsFacade, "profile">,
  memberId: string,
) =>
  defineRead({
    key: [...DISTRIBUTION_LISTS_KEY, "profile", memberId],
    run: (signal) => facade.profile(memberId, signal),
  });

export const listRead = (
  facade: Pick<DistributionListsFacade, "list">,
  id: string,
) =>
  defineRead({
    key: [...DISTRIBUTION_LISTS_KEY, "details", id],
    run: (signal) => facade.list(id, signal),
  });
