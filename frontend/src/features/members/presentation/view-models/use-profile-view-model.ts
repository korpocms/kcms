import { useQuery } from "@tanstack/react-query";
import type { MembersFacade } from "../../domain/public-api/members-facade";
import type { PageMode, ProfileState } from "../views/profile-view";
import { profileQuery } from "./member-queries";

/**
 * The state of a member's profile page, or with an undefined ID of the
 * caller's own. The page offers editing only to whom the API allows it.
 */
export function useProfileViewModel(
  facade: MembersFacade,
  memberId: string | undefined,
  pageMode: PageMode,
): { readonly state: ProfileState; readonly memberId: string | undefined } {
  const profile = useQuery(profileQuery(facade, memberId ?? null));
  if (profile.isPending) {
    return { state: { kind: "loading" }, memberId: undefined };
  }
  if (profile.isError) {
    return { state: { kind: "failed" }, memberId: undefined };
  }
  const outcome = profile.data;
  switch (outcome.kind) {
    case "no-own-member":
      return { state: { kind: "no-own-member" }, memberId: undefined };
    case "found":
      return {
        state: {
          kind: "loaded",
          name: outcome.profile.name,
          status:
            outcome.profile.status === null
              ? { kind: "none" }
              : { kind: "named", name: outcome.profile.status },
          action: outcome.profile.canEdit
            ? pageMode === "editing"
              ? { kind: "done" }
              : { kind: "edit" }
            : { kind: "none" },
        },
        memberId: outcome.profile.id,
      };
  }
}
