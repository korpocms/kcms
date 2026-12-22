import { useQuery } from "@tanstack/react-query";
import { positionsQuery, semesterQuery } from "../view-models/semester-queries";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * A Charge of a semester and who held it.
 */
export type SemesterCharge = {
  readonly positionId: string;
  readonly name: string;
  readonly holders: readonly { memberId: string; name: string }[];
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
  const facade = useSemestersFacade();
  const details = useQuery({
    ...semesterQuery(facade, semesterId),
    retry: false,
  }).data;
  const positions = useQuery({ ...positionsQuery(facade), retry: false }).data;
  if (details === undefined || positions === undefined) {
    return undefined;
  }
  return [...positions]
    .filter((position) => position.isCharge)
    .sort((a, b) => a.sortOrder - b.sortOrder)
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
