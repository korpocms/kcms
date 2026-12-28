import { useMessages } from "../../core/i18n/public-api/catalog";
import { useBierfamilieWerdegang } from "../../features/bierfamilie/presentation/entry/use-bierfamilie-werdegang";
import { useMemberPositions } from "../../features/semesters/presentation/entry/use-member-positions";
import { useSemesters } from "../../features/semesters/presentation/entry/use-semesters";
import { semesterOn } from "../../features/semesters/presentation/entry/semester-days";
import { profileMessages } from "./messages/profile-messages";
import { semesterHref } from "./navigation";

/**
 * What Semesters and Bierfamilie add to a member's profile: the offices
 * of the current semester as badges, and every office and Leib relation
 * as steps of the Werdegang, and the semester of a day with a link to
 * its page. Days before the first recorded semester are named by the
 * usual calendar, without a page.
 * Nothing while the member is not known or a feature's data is not
 * available to the caller.
 */
export function useProfileExtras(memberId: string | undefined) {
  const messages = useMessages(profileMessages);
  const positions = useMemberPositions(memberId) ?? [];
  const leib = useBierfamilieWerdegang(memberId) ?? [];
  const semesters = useSemesters() ?? [];
  return {
    semesterOf: (day: string) => {
      const semester = semesterOn(semesters, day);
      return semester === undefined
        ? { name: conventionalSemester(day, messages) }
        : { name: semester.displayName, href: semesterHref(semester.id) };
    },
    badges: positions
      .filter((position) => position.isCurrent)
      .map((position) =>
        messages.badge(position.positionName, position.semesterName),
      ),
    werdegang: [
      ...positions.map((position) => ({
        id: `position-${position.positionId}-${position.startsOn}`,
        day: position.startsOn,
        dateLabel: null,
        title: messages.position(position.positionName, position.abbreviation),
        detail: position.isCharge ? messages.charge : messages.office,
        category: position.isCharge ? messages.charges : messages.offices,
        kind: position.isCharge ? ("charge" as const) : ("office" as const),
        isCurrent: position.isCurrent,
        isDischarged: position.isDischarged === true,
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
        isDischarged: false,
      })),
    ],
  };
}

/**
 * The semester a day falls in by the usual calendar, for days before the
 * recorded semesters: April to September is the summer semester, October
 * to March the winter semester.
 */
function conventionalSemester(
  day: string,
  messages: (typeof profileMessages)["de-DE"],
): string {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  if (month >= 4 && month <= 9) {
    return messages.summerSemester(year);
  }
  return messages.winterSemester(month >= 10 ? year : year - 1);
}
