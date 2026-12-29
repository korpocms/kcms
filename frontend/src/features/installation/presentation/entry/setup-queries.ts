import type { ReadCache } from "../../../../core/query/public-api/read-cache";
import type { InstallationFacade } from "../../domain/public-api/installation-facade";
import { setupStatusRead } from "../view-models/setup-status-query";

/**
 * Whether the setup is finished, from the setup state in the cache, loaded
 * once. app/composition uses it to send every route to the setup until it
 * is finished, as the API offers nothing else before (ADR 025). Rejects
 * with the RequestFailure, so the route shows its error page.
 */
export async function setupFinished(
  cache: ReadCache,
  facade: InstallationFacade,
): Promise<boolean> {
  const status = await cache.load(setupStatusRead(facade));
  return status.step === "installed";
}
