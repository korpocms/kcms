import type { ReactElement } from "react";
import { useCircularsViewModel } from "../view-models/use-circulars-view-model";
import { CircularsView } from "../views/circulars-view";
import { useCircularsFacade } from "./circulars-facade-context";

/**
 * The page "Rundbrief" (PRD 010). Needs circulars.send; the navigation
 * leads here only for users who hold it.
 */
export function CircularsScreen(): ReactElement {
  const viewModel = useCircularsViewModel(useCircularsFacade());
  return <CircularsView {...viewModel} />;
}
