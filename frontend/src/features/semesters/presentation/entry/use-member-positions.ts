import { useQuery } from "@tanstack/react-query";
import type { MemberPositionEntry } from "../../domain/public-api/semesters-facade";
import { memberPositionsQuery } from "../view-models/semester-queries";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * Every position the member held, ordered by the semester's start, for
 * the badges and the Werdegang of the profile page. Undefined while
 * loading or after a failure.
 */
export function useMemberPositions(
  memberId: string,
): readonly MemberPositionEntry[] | undefined {
  return useQuery(memberPositionsQuery(useSemestersFacade(), memberId)).data;
}
