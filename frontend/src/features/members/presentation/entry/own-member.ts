import { useQuery } from "@tanstack/react-query";
import { photoQuery, profileQuery } from "../view-models/member-queries";
import { useMembersFacade } from "./members-facade-context";

/**
 * The member of the signed-in account as the app's frame shows it: its
 * full name, the name to address it by, which is its Spitzname if it has
 * one, and its photo as a data URL. Until the member loads, and for an
 * account without one, both names are accountName and the photo is
 * undefined.
 */
export function useOwnMember(accountName: string): {
  readonly name: string;
  readonly callName: string;
  readonly photoUrl?: string;
} {
  const facade = useMembersFacade();
  const profile = useQuery(profileQuery(facade, null));
  const own = profile.data?.kind === "found" ? profile.data.profile : undefined;
  const photo = useQuery({
    ...photoQuery(facade, own?.id ?? "", "square"),
    enabled: own?.hasPhoto === true,
  });
  const name = own?.name ?? accountName;
  return {
    name,
    callName: own?.nickname ?? name,
    photoUrl: photo.data ?? undefined,
  };
}
