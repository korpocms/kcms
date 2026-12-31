import type {
  ListCandidateEntry,
  ListDetailsEntry,
  ListEntryOutcome,
} from "../../domain/public-api/distribution-lists-facade";
import type { AddingOffer } from "../views/manage-lists-view";

/**
 * Whether members can be added to the Verteiler by hand, or why not.
 */
export function addingOffer(
  details: ListDetailsEntry,
  canManageMembers: boolean,
): AddingOffer {
  if (!canManageMembers) {
    return "hidden";
  }
  if (details.candidates.length > 0) {
    return "offered";
  }
  if (details.members.some(({ reason }) => reason === "by_hand")) {
    return "nobody-left";
  }
  return [...details.statusRules, ...details.positionRules].some(
    ({ rule }) => rule === "by_hand",
  )
    ? "nobody-with-rule"
    : "no-rule";
}

/**
 * The candidates whose name has every word of the query, ignoring case
 * and accents.
 */
export function foundCandidates(
  candidates: readonly ListCandidateEntry[],
  query: string,
): readonly ListCandidateEntry[] {
  const words = folded(query).split(/\s+/u);
  return candidates.filter(({ name }) =>
    words.every((word) => folded(name).includes(word)),
  );
}

/** Those of the chosen members who can still be added. */
export function stillAddable(
  chosen: readonly string[],
  candidates: readonly ListCandidateEntry[],
): readonly string[] {
  return chosen.filter((id) =>
    candidates.some(({ memberRef }) => memberRef === id),
  );
}

/**
 * Adds the members one after the other and gives the last outcome. The
 * first who is not added keeps those after them from being sent; those
 * before them stay added.
 */
export async function addEach(
  memberIds: readonly [string, ...string[]],
  add: (memberId: string) => Promise<ListEntryOutcome>,
): Promise<ListEntryOutcome> {
  const [first, ...others] = memberIds;
  let outcome = await add(first);
  for (const memberId of others) {
    if (outcome.kind !== "saved") {
      return outcome;
    }
    outcome = await add(memberId);
  }
  return outcome;
}

function folded(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ß/gu, "ss")
    .toLowerCase();
}
