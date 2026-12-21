import type { ReactElement, ReactNode } from "react";
import { useSemestersViewModel } from "../view-models/use-semesters-view-model";
import { SemestersView } from "../views/semesters-view";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * The semester administration. navigation is the management navigation
 * the app shows above it.
 */
export function SemestersScreen(props: {
  navigation: ReactNode;
}): ReactElement {
  const viewModel = useSemestersViewModel(useSemestersFacade());
  return <SemestersView {...viewModel} navigation={props.navigation} />;
}
