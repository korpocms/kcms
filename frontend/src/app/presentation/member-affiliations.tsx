import { getRouteApi } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { AffiliationsProfileSection } from "../../features/affiliations/presentation/entry/affiliations-profile-section";
import { useAffiliationMarks } from "./use-affiliation-marks";

const shell = getRouteApi("/shell");

/**
 * A member's memberships in other associations, the same on the profile
 * and in the member administration. Loads nothing for a user who may not
 * even see their own memberships.
 */
export function MemberAffiliations(props: {
  memberId: string;
}): ReactElement | null {
  const { user } = shell.useRouteContext();
  switch (user.seesAffiliations) {
    case false:
      return null;
    case true:
      return (
        <AffiliationsProfileSection
          // Another member starts without the last one's panel and toast.
          key={props.memberId}
          memberId={props.memberId}
          useMarks={useAffiliationMarks}
        />
      );
  }
}
