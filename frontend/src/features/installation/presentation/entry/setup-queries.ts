import type { QueryClient } from "@tanstack/react-query";
import type { InstallationFacade } from "../../domain/public-api/installation-facade";
import { setupStatusQuery } from "../view-models/setup-status-query";

/**
 * Whether the setup is finished, from the setup state in the query cache,
 * loaded once. app/composition uses it to send every route to the setup
 * until it is finished, as the API offers nothing else before (ADR 025).
 */
export async function setupFinished(
  queryClient: QueryClient,
  facade: InstallationFacade,
): Promise<boolean> {
  const status = await queryClient.ensureQueryData(setupStatusQuery(facade));
  return status.step === "installed";
}
