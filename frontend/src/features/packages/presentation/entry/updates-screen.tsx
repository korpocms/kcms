import type { ReactElement } from "react";
import { useUpdatesViewModel } from "../view-models/use-updates-view-model";
import { UpdatesView } from "../views/updates-view";
import { usePackagesFacade } from "./packages-facade-context";

/**
 * The Updates page (PRD 003): the installed version and the state of its
 * updates. logHref is the address of the updates in the technical log.
 */
export function UpdatesScreen(props: { logHref: string }): ReactElement {
  const viewModel = useUpdatesViewModel(usePackagesFacade());
  return <UpdatesView {...viewModel} logHref={props.logHref} />;
}
