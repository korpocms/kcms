import { getRouteApi } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { AffiliationsProfileSection } from "../../features/affiliations/presentation/entry/affiliations-profile-section";
import { BierfamilieProfileSection } from "../../features/bierfamilie/presentation/entry/bierfamilie-profile-section";
import { KvProfileSection } from "../../features/kartellverband/presentation/entry/kv-profile-section";
import { ProfileScreen } from "../../features/members/presentation/entry/profile-screen";
import { NotfallkontakteProfileSection } from "../../features/notfallkontakte/presentation/entry/notfallkontakte-profile-section";
import { profileHref } from "./navigation";
import { useAffiliationMarks } from "./use-affiliation-marks";
import { useProfileExtras } from "./use-profile-extras";

const shell = getRouteApi("/shell");

/**
 * A member's profile, or with an undefined memberId the caller's own,
 * the same on its page and in the panel of the people page. The sections
 * of other features follow in full width in the order the app chooses;
 * Semesters and Bierfamilie add to the header and the Werdegang. onBack
 * adds the back button to the people to a member's profile.
 */
export function MemberProfile(props: {
  memberId: string | undefined;
  onBack?: () => void;
}): ReactElement {
  const { user } = shell.useRouteContext();
  return (
    <ProfileScreen
      memberId={props.memberId}
      useExtras={useProfileExtras}
      onBack={props.onBack}
      sections={(id) => (
        <>
          <BierfamilieProfileSection memberId={id} profileHref={profileHref} />
          {affiliations(user.seesAffiliations, id)}
          <KvProfileSection memberId={id} />
          <NotfallkontakteProfileSection memberId={id} />
        </>
      )}
    />
  );
}

/** Loads nothing for a user who may not even see their own memberships. */
function affiliations(isSeen: boolean, memberId: string): ReactNode {
  switch (isSeen) {
    case false:
      return null;
    case true:
      return (
        <AffiliationsProfileSection
          memberId={memberId}
          useMarks={useAffiliationMarks}
        />
      );
  }
}
