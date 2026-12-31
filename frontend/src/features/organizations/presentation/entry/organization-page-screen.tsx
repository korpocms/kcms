import type { ReactElement, ReactNode } from "react";
import { useOrganizationPageViewModel } from "../view-models/use-organization-page-view-model";
import { OrganizationPageView } from "../views/organization-page-view";
import { useOrganizationsFacade } from "./organizations-facade-context";

/**
 * The page of the organization with the slug (PRD 015). organizationHref
 * is the address of another organization's page; onBack leads to the
 * Korporationsverzeichnis. sections renders what other features show
 * about the organization, below its own sections.
 */
export function OrganizationPageScreen(props: {
  slug: string;
  organizationHref: (slug: string) => string;
  onBack: () => void;
  sections: (organizationId: string) => ReactNode;
}): ReactElement {
  const { organizationId, ...viewModel } = useOrganizationPageViewModel(
    useOrganizationsFacade(),
    props.slug,
    props.organizationHref,
  );
  return (
    <OrganizationPageView
      {...viewModel}
      onBack={props.onBack}
      sections={organizationId === null ? null : props.sections(organizationId)}
    />
  );
}
