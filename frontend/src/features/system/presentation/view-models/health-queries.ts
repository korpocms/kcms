import { queryOptions } from "@tanstack/react-query";
import type { SystemFacade } from "../../domain/public-api/system-facade";

/**
 * Every health query starts with this key, so saving the worker limit
 * can invalidate them all at once.
 */
export const HEALTH_QUERY_KEY = ["system", "health"] as const;

/**
 * The health figures of a window of whole UTC hours. The key holds the
 * times of the window, so a window resolved anew reads them anew.
 */
export function healthQuery(
  facade: SystemFacade,
  window: { readonly from: Date; readonly to: Date },
) {
  return queryOptions({
    queryKey: [
      ...HEALTH_QUERY_KEY,
      window.from.toISOString(),
      window.to.toISOString(),
    ],
    queryFn: () => facade.health(window.from, window.to),
  });
}
