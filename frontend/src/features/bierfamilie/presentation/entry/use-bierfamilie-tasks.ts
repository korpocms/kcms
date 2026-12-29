import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type { BierfamilieTaskView } from "../../domain/public-api/bierfamilie-facade";
import { tasksRead } from "../view-models/bierfamilie-queries";
import { useBierfamilieFacade } from "./bierfamilie-facade-context";

export type { BierfamilieTaskView };

/**
 * The open tasks of the caller's own Bierfamilie, such as for the start
 * page. Empty while loading, after a failure, or for callers the server
 * gives none.
 */
export function useBierfamilieTasks(): readonly BierfamilieTaskView[] {
  return latestData(useRead(tasksRead(useBierfamilieFacade()))) ?? [];
}
