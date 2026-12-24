import type { ReactElement } from "react";
import { useDirectoryViewModel } from "../view-models/use-directory-view-model";
import type { QueryChange } from "../view-models/use-members-view-model";
import { DirectoryView } from "../views/directory-view";
import { useMembersFacade } from "./members-facade-context";

/**
 * The people of the association as a grid, each linking to their profile
 * at profileHref. chargen names the Chargen of the current semester by
 * the ID of the member who holds them. query is the search query in the
 * address (PRD 011); onQueryChange gets a changed one, typed or written
 * by the filter. globalSearchHref is the address of a query in the
 * global search.
 */
export function DirectoryScreen(props: {
  profileHref: (memberId: string) => string;
  chargen: ReadonlyMap<string, readonly string[]>;
  query: string;
  onQueryChange: (query: string, change: QueryChange) => void;
  globalSearchHref: (query: string) => string;
}): ReactElement {
  const viewModel = useDirectoryViewModel(
    useMembersFacade(),
    props.chargen,
    props,
  );
  return <DirectoryView {...viewModel} profileHref={props.profileHref} />;
}
