import type { ReactElement } from "react";
import { useImportViewModel } from "../view-models/use-import-view-model";
import { useManageViewModel } from "../view-models/use-manage-view-model";
import { ManageView } from "../views/manage-view";
import { useOrganizationsFacade } from "./organizations-facade-context";

/**
 * Verwaltung › Korporationen: the register's organizations to create,
 * change, delete, and import from a file (PRD 015). organizationHref is the address of an
 * organization's page; onOpenPage opens the page of the organization
 * with the slug, and onOpenPalette the palette of the colours.
 */
export function ManageOrganizationsScreen(props: {
  organizationHref: (slug: string) => string;
  onOpenPage: (slug: string) => void;
  onOpenPalette: () => void;
}): ReactElement {
  const facade = useOrganizationsFacade();
  const viewModel = useManageViewModel(facade, props);
  const importDialog = useImportViewModel(facade, props);
  return <ManageView {...viewModel} importDialog={importDialog} />;
}
