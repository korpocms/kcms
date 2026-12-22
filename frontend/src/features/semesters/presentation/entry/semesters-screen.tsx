import type { ReactElement } from "react";
import { useSemestersViewModel } from "../view-models/use-semesters-view-model";
import { SemestersView } from "../views/semesters-view";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * The semester administration.
 */
export function SemestersScreen(): ReactElement {
  const viewModel = useSemestersViewModel(useSemestersFacade());
  return <SemestersView {...viewModel} />;
}
