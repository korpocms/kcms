import type { ReactElement } from "react";
import {
  type QueryChange,
  useSemestersViewModel,
} from "../view-models/use-semesters-view-model";
import { SemestersView } from "../views/semesters-view";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * The semester administration. query is the search query in the address
 * (PRD 011); onQueryChange gets a changed one, typed or written by a
 * filter control. globalSearchHref is the address of a query in the
 * global search.
 */
export function SemestersScreen(props: {
  query: string;
  onQueryChange: (query: string, change: QueryChange) => void;
  globalSearchHref: (query: string) => string;
}): ReactElement {
  const viewModel = useSemestersViewModel(useSemestersFacade(), props);
  return <SemestersView {...viewModel} />;
}
