import { useQuery } from "@tanstack/react-query";
import type { MembersFacade } from "../../domain/public-api/members-facade";
import type { ProfileState } from "../views/profile-view";
import { profileQuery } from "./member-queries";

/**
 * The state of a member's profile page, or with an undefined ID of the
 * caller's own, and the ID of the member it shows once loaded.
 */
export function useProfileViewModel(
  facade: MembersFacade,
  memberId: string | undefined,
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
    case "not-found":
      return { state: { kind: "not-found" }, memberId: undefined };
    case "found":
      return {
        state: {
          kind: "loaded",
          name: outcome.profile.name,
          status:
            outcome.profile.status === null
              ? { kind: "none" }
              : { kind: "named", name: outcome.profile.status },
        },
        memberId: outcome.profile.id,
      };
  }
}
