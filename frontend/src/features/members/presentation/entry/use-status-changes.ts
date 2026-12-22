import { useQuery } from "@tanstack/react-query";
import type { StatusChangeEntry } from "../../domain/public-api/members-facade";
import { statusChangesQuery } from "../view-models/member-queries";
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
  return useQuery(statusChangesQuery(useMembersFacade(), from, to)).data;
}
