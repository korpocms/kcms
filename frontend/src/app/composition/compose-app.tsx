import { QueryClient } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { createRpcClient } from "../../core/network/public-api/rpc-client";
import { localPreference } from "../../core/storage/public-api/local-preference";
import { createPluginBrowserStorage } from "../../core/storage/public-api/plugin-browser-storage";
import { browserKeepsSecureCookies } from "../../core/storage/public-api/secure-cookies";
import { AccessPermission } from "../../features/access/domain/public-api/access-permission";
import { createAccessFacade } from "../../features/access/domain/public-api/access-facade";
import { AccessFacadeProvider } from "../../features/access/presentation/entry/access-facade-context";
import { currentSession } from "../../features/access/presentation/entry/session-queries";
import { createInstallationFacade } from "../../features/installation/domain/public-api/installation-facade";
import { InstallationFacadeProvider } from "../../features/installation/presentation/entry/installation-facade-context";
import { setupFinished } from "../../features/installation/presentation/entry/setup-queries";
import { createKartellverbandFacade } from "../../features/kartellverband/domain/public-api/kartellverband-facade";
import { KartellverbandFacadeProvider } from "../../features/kartellverband/presentation/entry/kartellverband-facade-context";
import { createMembersFacade } from "../../features/members/domain/public-api/members-facade";
import { MembersFacadeProvider } from "../../features/members/presentation/entry/members-facade-context";
import { RegistrationPermission } from "../../features/registration/domain/public-api/registration-permission";
import { createRegistrationFacade } from "../../features/registration/domain/public-api/registration-facade";
import { RegistrationFacadeProvider } from "../../features/registration/presentation/entry/registration-facade-context";
import { createPackagesFacade } from "../../features/packages/domain/public-api/packages-facade";
import { createSemestersFacade } from "../../features/semesters/domain/public-api/semesters-facade";
import { SemestersFacadeProvider } from "../../features/semesters/presentation/entry/semesters-facade-context";
import { createPluginContributions } from "../plugins/plugin-contributions";
import { App } from "../presentation/app";
import { createColorSchemeStore } from "../presentation/color-scheme";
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
  const membersFacade = createMembersFacade(rpc);
  const kartellverbandFacade = createKartellverbandFacade(rpc);
  const semestersFacade = createSemestersFacade(rpc);
  const registrationFacade = createRegistrationFacade(rpc);
  const colorScheme = createColorSchemeStore(localPreference("color-scheme"));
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
    colorScheme,
    cookies: browserKeepsSecureCookies() ? "kept" : "refused",
    setupFinished: () => setupFinished(queryClient, installationFacade),
    currentUser: async () => {
      const session = await currentSession(queryClient, accessFacade);
      return session.user === null
        ? null
        : {
            displayName: session.user.displayName,
            managesRegistrations: session.permissions.includes(
              RegistrationPermission.Manage,
            ),
            managesGroupPermissions: session.permissions.includes(
              AccessPermission.ManageGroupPermissions,
            ),
            administersUsers: session.permissions.includes(
              AccessPermission.AdministerUsers,
            ),
          };
    },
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
        <MembersFacadeProvider facade={membersFacade}>
          <KartellverbandFacadeProvider facade={kartellverbandFacade}>
            <SemestersFacadeProvider facade={semestersFacade}>
              <RegistrationFacadeProvider facade={registrationFacade}>
                <App
                  router={router}
                  queryClient={queryClient}
                  colorScheme={colorScheme}
                />
              </RegistrationFacadeProvider>
            </SemestersFacadeProvider>
          </KartellverbandFacadeProvider>
        </MembersFacadeProvider>
      </AccessFacadeProvider>
    </InstallationFacadeProvider>
  );
}
