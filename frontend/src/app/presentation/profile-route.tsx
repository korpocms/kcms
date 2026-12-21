import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { KvProfileSection } from "../../features/kartellverband/presentation/entry/kv-profile-section";
import { ProfileScreen } from "../../features/members/presentation/entry/profile-screen";

/**
 * A member's profile at /app/profile/<id>, and the caller's own at
 * /app/profile. ?mode=edit keeps the editing state across reloads
 * (ADR 036). The sections follow in the order the app chooses.
 */
export function ProfileRoute(): ReactElement {
  const { memberId } = useParams({ strict: false });
  const { mode } = useSearch({ strict: false });
  const navigate = useNavigate();
  return (
    <ProfileScreen
      memberId={memberId}
      pageMode={pageMode(mode)}
      onPageModeChange={(next) => {
        void navigate({ to: ".", search: search(next), replace: true });
      }}
      sections={(context) => <KvProfileSection {...context} />}
    />
  );
}

function pageMode(mode: "edit" | undefined): "viewing" | "editing" {
  switch (mode) {
    case "edit":
      return "editing";
    case undefined:
      return "viewing";
  }
}

function search(mode: "viewing" | "editing"): { mode?: "edit" } {
  switch (mode) {
    case "editing":
      return { mode: "edit" };
    case "viewing":
      return {};
  }
}
