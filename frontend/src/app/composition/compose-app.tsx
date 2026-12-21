import { QueryClient } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { createRpcClient } from "../../core/network/public-api/rpc-client";
import { browserKeepsSecureCookies } from "../../core/storage/public-api/secure-cookies";
import { createAccessFacade } from "../../features/access/domain/public-api/access-facade";
import { AccessFacadeProvider } from "../../features/access/presentation/entry/access-facade-context";
import { currentSession } from "../../features/access/presentation/entry/session-queries";
import { createInstallationFacade } from "../../features/installation/domain/public-api/installation-facade";
import { InstallationFacadeProvider } from "../../features/installation/presentation/entry/installation-facade-context";
import { setupFinished } from "../../features/installation/presentation/entry/setup-queries";
import { App } from "../presentation/app";
import { createAppRouter } from "../presentation/router";

/**
 * Builds the app: the API client, the feature facades, the query cache,
 * and the router, wired by hand (ADR 026).
 */
export function composeApp(): ReactElement {
  const rpc = createRpcClient();
  const accessFacade = createAccessFacade(rpc);
  const installationFacade = createInstallationFacade(rpc);
  const queryClient = new QueryClient({
    defaultOptions: {
      // The API client already retries while an update pauses the
      // installation (ADR 018); other errors are shown, not repeated.
      queries: { retry: false },
    },
  });
  const router = createAppRouter({
    cookies: browserKeepsSecureCookies() ? "kept" : "refused",
    setupFinished: () => setupFinished(queryClient, installationFacade),
    currentUser: async () =>
      (await currentSession(queryClient, accessFacade)).user,
    signOut: async () => {
      try {
        await accessFacade.logout();
      } finally {
        // Forget the session and every answer loaded for the user.
        queryClient.clear();
        await router.navigate({ to: "/login" });
      }
    },
  });
  return (
    <InstallationFacadeProvider facade={installationFacade}>
      <AccessFacadeProvider facade={accessFacade}>
        <App router={router} queryClient={queryClient} />
      </AccessFacadeProvider>
    </InstallationFacadeProvider>
  );
}
