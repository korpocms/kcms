import { QueryClient } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { createRpcClient } from "../../core/network/public-api/rpc-client";
import { createPluginBrowserStorage } from "../../core/storage/public-api/plugin-browser-storage";
import { browserKeepsSecureCookies } from "../../core/storage/public-api/secure-cookies";
import { createAccessFacade } from "../../features/access/domain/public-api/access-facade";
import { AccessFacadeProvider } from "../../features/access/presentation/entry/access-facade-context";
import { currentSession } from "../../features/access/presentation/entry/session-queries";
import { createInstallationFacade } from "../../features/installation/domain/public-api/installation-facade";
import { InstallationFacadeProvider } from "../../features/installation/presentation/entry/installation-facade-context";
import { setupFinished } from "../../features/installation/presentation/entry/setup-queries";
import { createPackagesFacade } from "../../features/packages/domain/public-api/packages-facade";
import { createPluginContributions } from "../plugins/plugin-contributions";
import { App } from "../presentation/app";
import { createAppRouter } from "../presentation/router";

/**
 * Builds the app: the API client, the feature facades, the query cache,
 * the plugin loader, and the router, wired by hand (ADR 026).
 */
export function composeApp(): ReactElement {
  const rpc = createRpcClient();
  const accessFacade = createAccessFacade(rpc);
  const installationFacade = createInstallationFacade(rpc);
  const packagesFacade = createPackagesFacade(rpc);
  const pluginStorage = createPluginBrowserStorage();
  const pluginContributions = createPluginContributions(packagesFacade, {
    rpc,
    storage: (pluginId, userKey) => pluginStorage.scope(pluginId, userKey),
  });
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
    // Loaded once per session: the query cache is cleared at logout, so
    // the next user registers the plugins anew with their own host.
    plugins: () =>
      queryClient.ensureQueryData({
        queryKey: ["app", "plugins"],
        queryFn: async () => {
          const session = await currentSession(queryClient, accessFacade);
          return pluginContributions({
            key: session.user?.email ?? "",
            permissions: session.permissions,
          });
        },
        staleTime: Number.POSITIVE_INFINITY,
      }),
    signOut: async () => {
      try {
        await accessFacade.logout();
      } finally {
        // Plugin data must not outlive the session (ADR 012, ADR 030).
        pluginStorage.clearAll();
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
