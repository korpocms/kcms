import { useNavigate, useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { BierfamilieProfileSection } from "../../features/bierfamilie/presentation/entry/bierfamilie-profile-section";
import { KvProfileSection } from "../../features/kartellverband/presentation/entry/kv-profile-section";
import { ProfileScreen } from "../../features/members/presentation/entry/profile-screen";
import { NotfallkontakteProfileSection } from "../../features/notfallkontakte/presentation/entry/notfallkontakte-profile-section";
import { profileHref } from "./navigation";
import { useProfileExtras } from "./use-profile-extras";

/**
 * A member's profile at /app/profile/<id>, and the caller's own at
 * /app/profile. The sections of other features follow in full width in
 * the order the app chooses; Semesters and Bierfamilie add to the header
 * and the Werdegang.
 */
export function ProfileRoute(): ReactElement {
  const { memberId } = useParams({ strict: false });
  const navigate = useNavigate();
  return (
    <ProfileScreen
      memberId={memberId}
      useExtras={useProfileExtras}
      onBack={() => {
        void navigate({ to: "/people" });
      }}
      sections={(id) => (
        <>
          <BierfamilieProfileSection memberId={id} profileHref={profileHref} />
          <KvProfileSection memberId={id} />
          <NotfallkontakteProfileSection memberId={id} />
        </>
      )}
    />
  );
}
