import type { ReactElement } from "react";
import {
  type QueryChange,
  useMembersViewModel,
} from "../view-models/use-members-view-model";
import { MembersView } from "../views/members-view";
import { useMembersFacade } from "./members-facade-context";

/**
 * The member administration. selectedId is the member in the address, and
 * onSelect changes it, onDeselect leaves the details. query is the search
 * query in the address (PRD 011); onQueryChange gets a changed one, typed
 * or written by a filter control. globalSearchHref is the address of a
 * query in the global search, profileHref that of a member's profile page.
 */
export function MembersScreen(props: {
  selectedId: string | undefined;
  query: string;
  onSelect: (id: string) => void;
  onDeselect: () => void;
  onQueryChange: (query: string, change: QueryChange) => void;
  globalSearchHref: (query: string) => string;
  profileHref: (memberId: string) => string;
}): ReactElement {
  const viewModel = useMembersViewModel(useMembersFacade(), props);
  return <MembersView {...viewModel} profileHref={props.profileHref} />;
}
