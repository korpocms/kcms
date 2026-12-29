import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  MembersFacade,
  StatusChangeEntry,
} from "../../domain/public-api/members-facade";
import type { SemesterStatusState } from "../views/semester-status-view";
import { statusChangesRead } from "./member-queries";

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
  const changes = useRead(statusChangesRead(facade, from, to));
  switch (changes.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return loadedState(changes.data);
  }
}

function loadedState(
  changes: readonly StatusChangeEntry[],
): SemesterStatusState {
  const groups = new Map<
    number,
    {
      statusName: string;
      people: { memberId: string; name: string; since: string }[];
    }
  >();
  for (const change of changes) {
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
