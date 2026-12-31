import type { ReactElement } from "react";
import { useAffiliationsSectionViewModel } from "../view-models/use-affiliations-section-view-model";
import { AffiliationsSectionView } from "../views/affiliations-section-view";
import type { UseAffiliationMarks } from "./affiliation-marks";
import { useAffiliationsFacade } from "./affiliations-facade-context";

/**
 * The section "Weitere Mitgliedschaften" of a member's profile page (PRD
 * 017). It loads and checks on its own, shows nothing if the caller may
 * not see it, and offers to add a membership if the caller may change
 * them. useMarks gives the band and the address of each organization.
 */
export function AffiliationsProfileSection(props: {
  memberId: string;
  useMarks: UseAffiliationMarks;
}): ReactElement {
  const viewModel = useAffiliationsSectionViewModel(
    useAffiliationsFacade(),
    props.memberId,
    props.useMarks,
  );
  return <AffiliationsSectionView {...viewModel} />;
}
