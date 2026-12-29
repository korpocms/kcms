import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type { StatusChangeEntry } from "../../domain/public-api/members-facade";
import { statusChangesRead } from "../view-models/member-queries";
import { useMembersFacade } from "./members-facade-context";

/**
 * The status changes of all members from from to before to, each
 * YYYY-MM-DD, oldest first, such as for the timeline of the start page.
 * Undefined while loading or after a failure.
 */
export function useStatusChanges(
  from: string,
  to: string,
): readonly StatusChangeEntry[] | undefined {
  return latestData(useRead(statusChangesRead(useMembersFacade(), from, to)));
}
