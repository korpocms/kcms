import type { ReactElement } from "react";
import { useListsSectionViewModel } from "../view-models/use-lists-section-view-model";
import { ListsSectionView } from "../views/lists-section-view";
import { useDistributionListsFacade } from "./distribution-lists-facade-context";

/**
 * The section "Verteiler" of a member's profile page (PRD 014). It loads
 * and checks on its own, shows nothing if the caller may not see it or
 * there is no Verteiler for the member, and has switches where the caller
 * may join and leave.
 */
export function DistributionListsProfileSection(props: {
  memberId: string;
}): ReactElement {
  // A message about the last choice belongs to one profile only.
  return <Section key={props.memberId} memberId={props.memberId} />;
}

function Section(props: { memberId: string }): ReactElement {
  const viewModel = useListsSectionViewModel(
    useDistributionListsFacade(),
    props.memberId,
  );
  return <ListsSectionView {...viewModel} />;
}
