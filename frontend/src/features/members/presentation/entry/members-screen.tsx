import type { ReactElement } from "react";
import { useMembersViewModel } from "../view-models/use-members-view-model";
import { MembersView } from "../views/members-view";
import { useMembersFacade } from "./members-facade-context";

/**
 * The member administration. selectedId is the member in the address, and
 * onSelect changes it, onDeselect leaves the details.
 */
export function MembersScreen(props: {
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  onDeselect: () => void;
}): ReactElement {
  const viewModel = useMembersViewModel(
    useMembersFacade(),
    props.selectedId,
    props.onSelect,
    props.onDeselect,
  );
  return <MembersView {...viewModel} />;
}
