import type { ReactElement } from "react";
import { useOrganizationPageViewModel } from "../view-models/use-organization-page-view-model";
import { OrganizationPageView } from "../views/organization-page-view";
import { useOrganizationsFacade } from "./organizations-facade-context";

/**
 * The page of the organization with the slug (PRD 015). organizationHref
 * is the address of another organization's page; onBack leads to the
 * Korporationsverzeichnis.
 */
export function OrganizationPageScreen(props: {
  slug: string;
  organizationHref: (slug: string) => string;
  onBack: () => void;
}): ReactElement {
  const viewModel = useOrganizationPageViewModel(
    useOrganizationsFacade(),
    props.slug,
    props.organizationHref,
  );
  return <OrganizationPageView {...viewModel} onBack={props.onBack} />;
}
