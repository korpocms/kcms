import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { MemberProfile } from "./member-profile";
import { profileBack } from "./navigation";
import { queryOf } from "./query-search";

/**
 * A member's profile at /app/profile/<id>, with a back button to the
 * people, where the person stays open beside the list it was expanded
 * from (its query as ?q=…), and the caller's own at /app/profile, which
 * the navigation opens.
 */
export function ProfileRoute(): ReactElement {
  const { memberId } = useParams({ strict: false });
  const query = queryOf(useSearch({ strict: false }));
  const navigate = useNavigate();
  return (
    <MemberProfile
      memberId={memberId}
      onBack={() => {
        void navigate({ href: profileBack(memberId, query) });
      }}
    />
  );
}
