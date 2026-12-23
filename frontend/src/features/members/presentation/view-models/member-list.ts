import type {
  FoundMember,
  MembershipStatus,
} from "../../domain/public-api/members-facade";
import type {
  FoundMemberItem,
  Guesses,
  StatusLabel,
} from "../views/members-view";

/**
 * The members found as the list shows them: the full name with the parts
 * that matched, guesses marked as such (PRD 011, "Words match without
 * exact spelling"), and the status today. guesses says whether the list
 * explains that some names are only written or sound alike.
 */
export function foundMemberItems(
  members: readonly FoundMember[],
  statuses: readonly MembershipStatus[],
): {
  readonly members: readonly FoundMemberItem[];
  readonly guesses: Guesses;
} {
  return {
    members: members.map((member) => ({
      id: member.id,
      name: `${member.firstName} ${member.lastName}`,
      highlights: member.highlights,
      isGuess: member.guessed,
      status: statusLabel(member.statusId, statuses),
    })),
    guesses: members.some((member) => member.guessed) ? "some" : "none",
  };
}

/** The label of a status by its ID: none, unknown, or its name. */
export function statusLabel(
  statusId: string | null,
  statuses: readonly MembershipStatus[],
): StatusLabel {
  if (statusId === null) {
    return { kind: "none" };
  }
  const status = statuses.find((candidate) => candidate.id === statusId);
  return status === undefined
    ? { kind: "unknown" }
    : { kind: "status", name: status.displayName };
}
