import type { ReactElement } from "react";
import { useBierfamilieSectionViewModel } from "../view-models/use-bierfamilie-section-view-model";
import { BierfamilieSectionView } from "../views/bierfamilie-section-view";
import { useBierfamilieFacade } from "./bierfamilie-facade-context";

/**
 * The Bierfamilie section of a member's profile page (ADR 036): the
 * Leibbursch and the Leibfüchse, each linking to their profile at
 * profileHref. It loads and checks on its own, shows nothing if the
 * caller may not see it, and shows its edit button if the caller may
 * change the Leibbursch.
 */
export function BierfamilieProfileSection(props: {
  memberId: string;
  profileHref: (memberId: string) => string;
}): ReactElement {
  const viewModel = useBierfamilieSectionViewModel(
    useBierfamilieFacade(),
    props.memberId,
  );
  return (
    <BierfamilieSectionView {...viewModel} profileHref={props.profileHref} />
  );
}
