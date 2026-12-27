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
 * filter control. onOpenPage opens the page of a semester, the record
 * at full size.
 */
export function SemestersScreen(props: {
  query: string;
  onOpenPage: (semesterId: string) => void;
  onQueryChange: (query: string, change: QueryChange) => void;
}): ReactElement {
  const viewModel = useSemestersViewModel(useSemestersFacade(), props);
  const selectedId = viewModel.state.selectedId;
  return (
    <SemestersView
      {...viewModel}
      onOpenPage={() => {
        if (selectedId !== undefined) {
          props.onOpenPage(selectedId);
        }
      }}
    />
  );
}
