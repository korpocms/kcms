import type { ReactElement, ReactNode } from "react";
import type { ProfileExtras } from "../../domain/public-api/profile-extras";
import { useProfileViewModel } from "../view-models/use-profile-view-model";
import { type ProfileBack, ProfileView } from "../views/profile-view";
import { useMembersFacade } from "./members-facade-context";

/**
 * A member's profile page, or with an undefined memberId the caller's
 * own. sections renders the sections of the features for the member, in
 * the order app chose; each offers its own edit button and popup
 * (ADR 036). useExtras is a hook that adds what other features know,
 * such as offices and Bierfamilie, to the header and the Werdegang; it is
 * called on every render with the member's ID once known. onBack leads
 * back to the people of the association; the caller's own profile, which
 * the navigation opens, and one without onBack, such as in a panel, have
 * no back button.
 */
export function ProfileScreen(props: {
  memberId: string | undefined;
  sections: (memberId: string) => ReactNode;
  useExtras: (memberId: string | undefined) => ProfileExtras;
  onBack?: () => void;
}): ReactElement {
  const { memberId, ...viewModel } = useProfileViewModel(
    useMembersFacade(),
    props.memberId,
    props.useExtras,
  );
  return (
    <ProfileView
      {...viewModel}
      sections={memberId === undefined ? null : props.sections(memberId)}
      back={profileBack(props.memberId, props.onBack)}
    />
  );
}

function profileBack(
  memberId: string | undefined,
  onBack: (() => void) | undefined,
): ProfileBack {
  if (memberId === undefined || onBack === undefined) {
    return { kind: "none" };
  }
  return { kind: "people", onPress: onBack };
}
