import type { ReactElement, ReactNode } from "react";
import { useRequestsViewModel } from "../view-models/use-requests-view-model";
import { RequestsView } from "../views/requests-view";
import { useRegistrationFacade } from "./registration-facade-context";

/**
 * The request administration. navigation is the management navigation
 * the app shows above it.
 */
export function RequestsScreen(props: { navigation: ReactNode }): ReactElement {
  const viewModel = useRequestsViewModel(useRegistrationFacade());
  return <RequestsView {...viewModel} navigation={props.navigation} />;
}
