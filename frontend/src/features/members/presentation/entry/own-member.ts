import { useQuery } from "@tanstack/react-query";
import { photoQuery, profileQuery } from "../view-models/member-queries";
import { useMembersFacade } from "./members-facade-context";

/**
 * The member of the signed-in account as the app's frame shows it: its
 * name, Spitzname, and photo as a data URL. Until the member loads, and
 * for an account without one, the name is accountName and the others are
 * undefined.
 */
export function useOwnMember(accountName: string): {
  readonly name: string;
  readonly nickname?: string;
  readonly photoUrl?: string;
} {
  const facade = useMembersFacade();
  const profile = useQuery(profileQuery(facade, null));
  const own = profile.data?.kind === "found" ? profile.data.profile : undefined;
  const photo = useQuery({
    ...photoQuery(facade, own?.id ?? ""),
    enabled: own?.hasPhoto === true,
  });
  return {
    name: own?.name ?? accountName,
    nickname: own?.nickname ?? undefined,
    photoUrl: photo.data ?? undefined,
  };
}
