import { useQuery } from "@tanstack/react-query";
import type { BierfamilieTaskView } from "../../domain/public-api/bierfamilie-facade";
import { BIERFAMILIE_QUERY_KEY } from "../view-models/bierfamilie-queries";
import { useBierfamilieFacade } from "./bierfamilie-facade-context";

export type { BierfamilieTaskView };

/**
 * The open tasks of the caller's own Bierfamilie, such as for the start
 * page. Empty while loading, after a failure, or for callers the server
 * gives none.
 */
export function useBierfamilieTasks(): readonly BierfamilieTaskView[] {
  const facade = useBierfamilieFacade();
  return (
    useQuery({
      queryKey: [...BIERFAMILIE_QUERY_KEY, "tasks"],
      queryFn: () => facade.tasks(),
      retry: false,
    }).data ?? []
  );
}
