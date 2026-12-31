import type { ReactElement } from "react";
import { useOrganizationMembersViewModel } from "../view-models/use-organization-members-view-model";
import { OrganizationMembersView } from "../views/organization-members-view";
import { useAffiliationsFacade } from "./affiliations-facade-context";

/**
 * "Unsere Mitglieder" for the page of an organization: the own members
 * who belong, or belonged, to it. Render it only for users who may see
 * the memberships of every member. profileHref is the address of a
 * member's profile.
 */
export function OrganizationMembersSection(props: {
  organizationId: string;
  profileHref: (memberId: string) => string;
}): ReactElement {
  const viewModel = useOrganizationMembersViewModel(
    useAffiliationsFacade(),
    props.organizationId,
    props.profileHref,
  );
  return <OrganizationMembersView {...viewModel} />;
}
