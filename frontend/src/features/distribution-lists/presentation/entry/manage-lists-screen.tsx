import type { ReactElement } from "react";
import { useManageListsViewModel } from "../view-models/use-manage-lists-view-model";
import { ManageListsView } from "../views/manage-lists-view";
import { useDistributionListsFacade } from "./distribution-lists-facade-context";

/**
 * Verwaltung › Verteiler: every Verteiler with its number of members and
 * its rules (PRD 014). Needs distributionLists.view; without canManage,
 * for whoever lacks distributionLists.manage, it only shows them.
 */
export function ManageListsScreen(props: { canManage: boolean }): ReactElement {
  const viewModel = useManageListsViewModel(
    useDistributionListsFacade(),
    props.canManage,
  );
  return <ManageListsView {...viewModel} />;
}
