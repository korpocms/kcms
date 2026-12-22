import type { ReactElement } from "react";
import { useContactsSectionViewModel } from "../view-models/use-contacts-section-view-model";
import { ContactsSectionView } from "../views/contacts-section-view";
import { useNotfallkontakteFacade } from "./notfallkontakte-facade-context";

/**
 * The emergency contacts section of a member's profile page (ADR 036). It
 * loads and checks on its own, shows nothing if the caller may not see
 * the contacts, and shows its edit button if the caller may change them.
 */
export function NotfallkontakteProfileSection(props: {
  memberId: string;
}): ReactElement {
  const viewModel = useContactsSectionViewModel(
    useNotfallkontakteFacade(),
    props.memberId,
  );
  return <ContactsSectionView {...viewModel} />;
}
