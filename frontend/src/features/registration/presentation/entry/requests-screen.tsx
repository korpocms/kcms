import type { ReactElement } from "react";
import { useRequestsViewModel } from "../view-models/use-requests-view-model";
import { RequestsView } from "../views/requests-view";
import { useRegistrationFacade } from "./registration-facade-context";

/**
 * The request administration.
 */
export function RequestsScreen(): ReactElement {
  const viewModel = useRequestsViewModel(useRegistrationFacade());
  return <RequestsView {...viewModel} />;
}
