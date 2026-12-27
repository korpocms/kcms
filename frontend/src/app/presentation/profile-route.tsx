import { useNavigate, useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { MemberProfile } from "./member-profile";

/**
 * A member's profile at /app/profile/<id>, with a back button to the
 * people, and the caller's own at /app/profile, which the navigation
 * opens.
 */
export function ProfileRoute(): ReactElement {
  const { memberId } = useParams({ strict: false });
  const navigate = useNavigate();
  return (
    <MemberProfile
      memberId={memberId}
      onBack={() => {
        void navigate({ to: "/people" });
      }}
    />
  );
}
