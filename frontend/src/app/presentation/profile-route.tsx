import { useNavigate, useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { KvProfileSection } from "../../features/kartellverband/presentation/entry/kv-profile-section";
import { ProfileScreen } from "../../features/members/presentation/entry/profile-screen";

/**
 * A member's profile at /app/profile/<id>, and the caller's own at
 * /app/profile. The sections follow in the order the app chooses.
 */
export function ProfileRoute(): ReactElement {
  const { memberId } = useParams({ strict: false });
  const navigate = useNavigate();
  return (
    <ProfileScreen
      memberId={memberId}
      onBack={() => {
        void navigate({ to: "/people" });
      }}
      sections={(id) => <KvProfileSection memberId={id} />}
    />
  );
}
