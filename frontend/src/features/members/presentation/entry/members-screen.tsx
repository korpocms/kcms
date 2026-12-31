import type { ReactElement, ReactNode } from "react";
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
 * or written by a filter control. profileHref is the address of a
 * member's profile page. sections renders the sections of other features
 * for the selected member, below the data record.
 */
export function MembersScreen(props: {
  selectedId: string | undefined;
  query: string;
  onSelect: (id: string) => void;
  onDeselect: () => void;
  onQueryChange: (query: string, change: QueryChange) => void;
  profileHref: (memberId: string) => string;
  sections: (memberId: string) => ReactNode;
}): ReactElement {
  const viewModel = useMembersViewModel(useMembersFacade(), props);
  return (
    <MembersView
      {...viewModel}
      profileHref={props.profileHref}
      sections={props.sections}
    />
  );
}
