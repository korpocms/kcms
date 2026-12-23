import type { ReactElement } from "react";
import { useChargenViewModel } from "../view-models/use-chargen-view-model";
import type { QueryChange } from "../view-models/use-semesters-view-model";
import { ChargenView } from "../views/chargen-view";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * The table of every Charge and Amt ever held (PRD 011). query is the
 * search query in the address; onQueryChange gets a changed one, typed or
 * written by a filter control or a column header. globalSearchHref is the
 * address of a query in the global search. onOpenMember opens a row's
 * member; without it, rows lead nowhere.
 */
export function ChargenScreen(props: {
  query: string;
  onQueryChange: (query: string, change: QueryChange) => void;
  globalSearchHref: (query: string) => string;
  onOpenMember?: (memberId: string) => void;
}): ReactElement {
  const viewModel = useChargenViewModel(useSemestersFacade(), props);
  return <ChargenView {...viewModel} />;
}
