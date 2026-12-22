import { useQuery } from "@tanstack/react-query";
import {
  positionsQuery,
  semesterQuery,
  semestersQuery,
} from "../view-models/semester-queries";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * The Chargen of the semester that includes today, by the ID of the
 * member who holds them, each in the order of the positions, such as for
 * the people page. Empty while loading, after a failure, outside a
 * semester, or if the caller may not view semesters.
 */
export function useCurrentChargen(): ReadonlyMap<string, readonly string[]> {
  const facade = useSemestersFacade();
  const today = localDay(new Date());
  const semesters =
    useQuery({ ...semestersQuery(facade), retry: false }).data ?? [];
  const current = semesters.find(
    (semester) =>
      semester.startsOn <= today &&
      (semester.endsOn === null || today <= semester.endsOn),
  );
  const details = useQuery({
    ...semesterQuery(facade, current?.id ?? ""),
    enabled: current !== undefined,
    retry: false,
  }).data;
  const positions = useQuery({ ...positionsQuery(facade), retry: false }).data;
  const chargen = new Map<string, string[]>();
  if (
    current === undefined ||
    details === undefined ||
    positions === undefined
  ) {
    return chargen;
  }
  for (const position of [...positions].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  )) {
    if (!position.isCharge) {
      continue;
    }
    for (const assignment of details.assignments) {
      if (assignment.positionId === position.id) {
        chargen.set(assignment.memberId, [
          ...(chargen.get(assignment.memberId) ?? []),
          position.displayName,
        ]);
      }
    }
  }
  return chargen;
}

function localDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
