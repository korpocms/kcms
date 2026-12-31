import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  AffiliationsFacade,
  OrganizationMemberEntry,
} from "../../domain/public-api/affiliations-facade";
import type {
  OrganizationMemberItem,
  OrganizationMembersState,
} from "../views/organization-members-view";
import { affiliationPeriod } from "./affiliation-period";
import { membersRead } from "./affiliations-queries";

/**
 * The members who belong to the organization. profileHref is the address
 * of a member's profile. A failed refresh keeps showing what is known.
 */
export function useOrganizationMembersViewModel(
  facade: AffiliationsFacade,
  organizationId: string,
  profileHref: (memberId: string) => string,
): { readonly state: OrganizationMembersState } {
  const read = useRead(membersRead(facade, organizationId));
  const data = latestData(read);
  if (data !== undefined) {
    return {
      state: {
        kind: "loaded",
        members: data.map((member) =>
          organizationMemberItem(member, profileHref, facade.semesterLabel),
        ),
      },
    };
  }
  return { state: { kind: read.kind === "failed" ? "failed" : "loading" } };
}

/** A member as the list shows them, the semesters written by labelOf. */
export function organizationMemberItem(
  member: OrganizationMemberEntry,
  profileHref: (memberId: string) => string,
  labelOf: (semester: string) => string,
): OrganizationMemberItem {
  const period = affiliationPeriod(member.steps, member.endedIn, labelOf);
  const latest = member.steps.at(-1);
  return {
    memberId: member.memberId,
    name: member.name,
    href: profileHref(member.memberId),
    standing:
      member.endedIn !== null
        ? { kind: "former", period }
        : latest === undefined
          ? { kind: "unknown" }
          : { kind: "current", step: latest.title, period },
  };
}
