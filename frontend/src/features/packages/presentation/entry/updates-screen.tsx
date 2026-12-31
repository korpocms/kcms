import type { ReactElement } from "react";
import { useUpdatesViewModel } from "../view-models/use-updates-view-model";
import { UpdatesView } from "../views/updates-view";
import { usePackagesFacade } from "./packages-facade-context";

/**
 * The Updates page (PRD 003): the installed version and the state of its
 * updates, looking for them, and installing one. logHref is the address of
 * the updates in the technical log. advance runs the background work that
 * is due, which holds the steps of an update.
 */
export function UpdatesScreen(props: {
  logHref: string;
  advance: () => Promise<unknown>;
}): ReactElement {
  const viewModel = useUpdatesViewModel(usePackagesFacade(), props.advance);
  return <UpdatesView {...viewModel} logHref={props.logHref} />;
}
