import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import { needsAttention } from "../view-models/needs-attention";
import { updatesRead } from "../view-models/updates-query";
import { usePackagesFacade } from "./packages-facade-context";

/** An update that waits for an administrator: to install it, or it failed. */
export type UpdatesAttention = {
  readonly kind: "available" | "failed";
  readonly version: string;
};

/**
 * The update that needs an administrator, or undefined while there is
 * none, it is loading, failed to load, or disabled. Enable it only for
 * users who hold packages.updates.manage: disabled, it never calls the
 * API.
 */
export function useUpdatesAttention(
  enabled: boolean,
): UpdatesAttention | undefined {
  const facade = usePackagesFacade();
  const overview = latestData(useRead(enabled ? updatesRead(facade) : null));
  const update = overview?.update ?? null;
  if (overview === undefined || update === null || !needsAttention(overview)) {
    return undefined;
  }
  return {
    kind: update.progress.state === "failed" ? "failed" : "available",
    version: update.version,
  };
}
