import { useMessages } from "../../core/i18n/public-api/catalog";
import { useBierfamilieWerdegang } from "../../features/bierfamilie/presentation/entry/use-bierfamilie-werdegang";
import { useMemberPositions } from "../../features/semesters/presentation/entry/use-member-positions";
import { useSemesters } from "../../features/semesters/presentation/entry/use-semesters";
import { profileMessages } from "./messages/profile-messages";

/**
 * What Semesters and Bierfamilie add to a member's profile: the offices
 * of the current semester as badges, and every office and Leib relation
 * as steps of the Werdegang, and the semester of a day. Nothing while the member is not known or a
 * feature's data is not available to the caller.
 */
export function useProfileExtras(memberId: string | undefined) {
  const messages = useMessages(profileMessages);
  const positions = useMemberPositions(memberId) ?? [];
  const leib = useBierfamilieWerdegang(memberId) ?? [];
  const semesters = useSemesters() ?? [];
  return {
    semesterOf: (day: string) =>
      semesters.find(
        (semester) =>
          semester.startsOn <= day &&
          (semester.endsOn === null || day <= semester.endsOn),
      )?.displayName ?? null,
    badges: positions
      .filter((position) => position.isCurrent)
      .map((position) =>
        messages.badge(position.positionName, position.semesterName),
      ),
    werdegang: [
      ...positions.map((position) => ({
        id: `position-${position.positionId}-${position.startsOn}`,
        day: position.startsOn,
        dateLabel: position.semesterName,
        title: position.positionName,
        detail: position.isCharge ? messages.charge : messages.office,
        category: position.isCharge ? messages.charges : messages.offices,
        kind: position.isCharge ? ("charge" as const) : ("office" as const),
        isCurrent: position.isCurrent,
      })),
      ...leib.map((entry) => ({
        id: entry.id,
        day: entry.date,
        dateLabel: null,
        title: entry.title,
        detail: null,
        category: messages.bierfamilie,
        kind: entry.kind,
        isCurrent: false,
      })),
    ],
  };
}
