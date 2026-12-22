import { useQuery } from "@tanstack/react-query";
import type { MembersFacade } from "../../domain/public-api/members-facade";
import type { SemesterStatusState } from "../views/semester-status-view";
import { statusChangesQuery } from "./member-queries";

/**
 * The status changes of a semester from from to before to, each
 * YYYY-MM-DD, grouped by status in the configured order, such as first
 * the new Füchse, then the new Burschen.
 */
export function useSemesterStatusViewModel(
  facade: MembersFacade,
  from: string,
  to: string,
): SemesterStatusState {
  const changes = useQuery(statusChangesQuery(facade, from, to));
  if (changes.isPending) {
    return { kind: "loading" };
  }
  if (changes.isError) {
    return { kind: "failed" };
  }
  const groups = new Map<
    number,
    {
      statusName: string;
      people: { memberId: string; name: string; since: string }[];
    }
  >();
  for (const change of changes.data) {
    const group = groups.get(change.statusRank) ?? {
      statusName: change.statusName,
      people: [],
    };
    group.people.push({
      memberId: change.memberId,
      name: change.memberName,
      since: change.since,
    });
    groups.set(change.statusRank, group);
  }
  return {
    kind: "loaded",
    groups: [...groups.entries()]
      .sort(([a], [b]) => a - b)
      .map(([, group]) => group),
  };
}
