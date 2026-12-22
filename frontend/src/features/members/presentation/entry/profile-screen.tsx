import type { ReactElement, ReactNode } from "react";
import { useProfileViewModel } from "../view-models/use-profile-view-model";
import { ProfileView } from "../views/profile-view";
import { useMembersFacade } from "./members-facade-context";

/**
 * A member's profile page, or with an undefined memberId the caller's
 * own. sections renders the sections of the features for the member, in
 * the order app chose; each offers its own edit button and popup
 * (ADR 036). onBack leads back to the people of the association.
 */
export function ProfileScreen(props: {
  memberId: string | undefined;
  sections: (memberId: string) => ReactNode;
  onBack: () => void;
}): ReactElement {
  const viewModel = useProfileViewModel(useMembersFacade(), props.memberId);
  const memberId = viewModel.memberId;
  return (
    <ProfileView
      state={viewModel.state}
      sections={memberId === undefined ? null : props.sections(memberId)}
      onBack={props.onBack}
    />
  );
}
