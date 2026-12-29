import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type { MemberPositionEntry } from "../../domain/public-api/semesters-facade";
import { memberPositionsRead } from "../view-models/semester-queries";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * Every position the member held, ordered by the semester's start, for
 * the badges and the Werdegang of the profile page. Undefined while
 * loading, after a failure, or while the member is not known yet.
 */
export function useMemberPositions(
  memberId: string | undefined,
): readonly MemberPositionEntry[] | undefined {
  const facade = useSemestersFacade();
  return latestData(
    useRead(
      memberId === undefined ? null : memberPositionsRead(facade, memberId),
    ),
  );
}
