import type {
  ChargierenDateEntry,
  ParticipantEntry,
} from "../../domain/public-api/chargieren-facade";
import type {
  MemberChoice,
  ParticipantItem,
  SignUpOffer,
} from "../views/participants-view";

/** The address of a member's page, or null for who may not see it. */
export type MemberHref = ((memberId: string) => string) | null;

/**
 * Whether the user can sign up or off. Nobody signs up for a cancelled
 * Chargiertermin, but signing off still works; a past one makes no
 * difference (PRD 016).
 */
export function signUpOffer(date: ChargierenDateEntry): SignUpOffer {
  if (date.ownMemberId === null) {
    return "none";
  }
  if (takesPart(date, date.ownMemberId)) {
    return "sign-off";
  }
  return date.isCancelled ? "none" : "sign-up";
}

/**
 * Who takes part, as the list shows them. Managers remove everyone but
 * themselves, who sign off instead.
 */
export function participantItems(
  date: ChargierenDateEntry,
  memberHref: MemberHref,
): readonly ParticipantItem[] {
  return date.participants.map(({ memberId, name }) => {
    const isOwn = memberId === date.ownMemberId;
    return {
      memberId,
      name,
      href: memberHref?.(memberId),
      isOwn,
      isRemovable: date.canManage && !isOwn,
    };
  });
}

/**
 * The members to choose from whose name has every word of the query,
 * ignoring case and accents, with those who already take part marked.
 */
export function memberChoices(
  members: readonly ParticipantEntry[],
  date: ChargierenDateEntry,
  query: string,
): readonly MemberChoice[] {
  const words = folded(query).split(/\s+/u);
  return members
    .filter(({ name }) => words.every((word) => folded(name).includes(word)))
    .map(({ memberId, name }) => ({
      memberId,
      name,
      isParticipant: takesPart(date, memberId),
    }));
}

/**
 * The chosen members who can still be added: known, and not taking part
 * meanwhile.
 */
export function addable(
  chosen: readonly string[],
  members: readonly ParticipantEntry[],
  date: ChargierenDateEntry,
): readonly string[] {
  return chosen.filter(
    (id) =>
      !takesPart(date, id) && members.some((member) => member.memberId === id),
  );
}

function takesPart(date: ChargierenDateEntry, memberId: string): boolean {
  return date.participants.some((member) => member.memberId === memberId);
}

function folded(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ß/gu, "ss")
    .toLowerCase();
}
