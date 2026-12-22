import { useQuery } from "@tanstack/react-query";
import type {
  PositionEntry,
  SemesterDetails,
} from "../../domain/public-api/semesters-facade";
import { positionsQuery, semesterQuery } from "../view-models/semester-queries";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * A Charge or Amt of a semester and who held it.
 */
export type SemesterCharge = {
  readonly positionId: string;
  readonly name: string;
  readonly holders: readonly { memberId: string; name: string }[];
};

/**
 * A semester with its first day, YYYY-MM-DD, its Chargen and its Ämter,
 * each in the order of the positions. Positions nobody held are left out.
 */
export type SemesterOffices = {
  readonly id: string;
  readonly displayName: string;
  readonly startsOn: string;
  readonly chargen: readonly SemesterCharge[];
  readonly aemter: readonly SemesterCharge[];
};

/**
 * The Chargen of the semester in the order of the positions, each with
 * its holders, such as for the start page. Charges nobody held are left
 * out. Undefined while loading, after a failure, or if the caller may not
 * view semesters.
 */
export function useSemesterChargen(
  semesterId: string,
): readonly SemesterCharge[] | undefined {
  const offices = useSemesterOffices(semesterId);
  return typeof offices === "object" ? offices.chargen : undefined;
}

/**
 * The semester with its Chargen and Ämter, such as for its own page.
 * Undefined while loading; missing if there is no such semester, it
 * failed to load, or the caller may not view semesters.
 */
export function useSemesterOffices(
  semesterId: string,
): SemesterOffices | "missing" | undefined {
  const facade = useSemestersFacade();
  const details = useQuery({
    ...semesterQuery(facade, semesterId),
    retry: false,
  });
  const positions = useQuery({ ...positionsQuery(facade), retry: false });
  if (details.isError || positions.isError) {
    return "missing";
  }
  if (details.data === undefined || positions.data === undefined) {
    return undefined;
  }
  const sorted = [...positions.data].sort((a, b) => a.sortOrder - b.sortOrder);
  return {
    ...details.data.semester,
    chargen: holdersOf(
      sorted.filter((position) => position.isCharge),
      details.data,
    ),
    aemter: holdersOf(
      sorted.filter((position) => !position.isCharge),
      details.data,
    ),
  };
}

function holdersOf(
  positions: readonly PositionEntry[],
  details: SemesterDetails,
): readonly SemesterCharge[] {
  return positions
    .map((position) => ({
      positionId: position.id,
      name: position.displayName,
      holders: details.assignments
        .filter((assignment) => assignment.positionId === position.id)
        .map((assignment) => ({
          memberId: assignment.memberId,
          name: assignment.memberName,
        })),
    }))
    .filter((charge) => charge.holders.length > 0);
}
