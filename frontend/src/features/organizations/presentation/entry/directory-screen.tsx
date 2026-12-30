import type { ReactElement } from "react";
import { useDirectoryViewModel } from "../view-models/use-directory-view-model";
import { DirectoryView } from "../views/directory-view";
import { useOrganizationsFacade } from "./organizations-facade-context";

/**
 * The Korporationsverzeichnis (PRD 015). query is the search query in the
 * address; onQueryChange gets a changed one as it is typed.
 * organizationHref is the address of an organization's page.
 */
export function DirectoryScreen(props: {
  query: string;
  onQueryChange: (query: string) => void;
  organizationHref: (slug: string) => string;
}): ReactElement {
  const viewModel = useDirectoryViewModel(useOrganizationsFacade(), props);
  return <DirectoryView {...viewModel} />;
}
