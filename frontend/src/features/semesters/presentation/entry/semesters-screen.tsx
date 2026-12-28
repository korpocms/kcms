import type { ReactElement } from "react";
import {
  type QueryChange,
  useSemestersViewModel,
} from "../view-models/use-semesters-view-model";
import { SemestersView } from "../views/semesters-view";
import { SemesterPanel } from "./semester-panel";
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
  return (
    <SemestersView
      {...viewModel}
      record={
        <SemesterPanel
          semesterId={viewModel.state.selectedId}
          onClose={viewModel.onDetailClose}
          onOpenPage={props.onOpenPage}
        />
      }
    />
  );
}
