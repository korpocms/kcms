import { useQueries } from "@tanstack/react-query";
import { photoQuery } from "../view-models/member-queries";
import { useMembersFacade } from "./members-facade-context";

/**
 * The square photos of the given members as data URLs, by member ID. Members
 * without a photo, and those still loading, are missing from the map.
 */
export function useMemberPhotos(
  memberIds: readonly string[],
): ReadonlyMap<string, string> {
  const facade = useMembersFacade();
  // ponytail: one request per member, as in the directory; a list endpoint when lists grow large.
  const photos = useQueries({
    queries: memberIds.map((id) => ({
      ...photoQuery(facade, id, "square"),
      retry: false,
    })),
  });
  const found = new Map<string, string>();
  memberIds.forEach((id, index) => {
    const url = photos[index]?.data;
    if (typeof url === "string") {
      found.set(id, url);
    }
  });
  return found;
}
