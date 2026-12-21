import type { ReactElement, ReactNode } from "react";
import { usePositionsViewModel } from "../view-models/use-positions-view-model";
import { PositionsView } from "../views/positions-view";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * The administration of positions. navigation is the management
 * navigation the app shows above it.
 */
export function PositionsScreen(props: {
  navigation: ReactNode;
}): ReactElement {
  const viewModel = usePositionsViewModel(useSemestersFacade());
  return <PositionsView {...viewModel} navigation={props.navigation} />;
}
