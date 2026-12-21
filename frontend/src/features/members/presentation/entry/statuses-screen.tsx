import type { ReactElement, ReactNode } from "react";
import { useStatusesViewModel } from "../view-models/use-statuses-view-model";
import { StatusesView } from "../views/statuses-view";
import { useMembersFacade } from "./members-facade-context";

/**
 * The administration of membership statuses. navigation is the
 * management navigation the app shows above it.
 */
export function StatusesScreen(props: { navigation: ReactNode }): ReactElement {
  const viewModel = useStatusesViewModel(useMembersFacade());
  return <StatusesView {...viewModel} navigation={props.navigation} />;
}
