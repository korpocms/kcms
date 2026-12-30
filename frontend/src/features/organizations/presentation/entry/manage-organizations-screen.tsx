import type { ReactElement } from "react";
import { useManageViewModel } from "../view-models/use-manage-view-model";
import { ManageView } from "../views/manage-view";
import { useOrganizationsFacade } from "./organizations-facade-context";

/**
 * Verwaltung › Korporationen: the register's organizations to create,
 * change, and delete (PRD 015). organizationHref is the address of an
 * organization's page; onOpenPage opens the page of the organization
 * with the slug, and onOpenPalette the palette of the colours.
 */
export function ManageOrganizationsScreen(props: {
  organizationHref: (slug: string) => string;
  onOpenPage: (slug: string) => void;
  onOpenPalette: () => void;
}): ReactElement {
  const viewModel = useManageViewModel(useOrganizationsFacade(), props);
  return <ManageView {...viewModel} />;
}
