import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import { createPackagesAssembly } from "../internal/assembly/packages-assembly";
import type { PluginFrontendView } from "./plugin-frontend-view";

/**
 * The Packages feature for the rest of the frontend: the enabled plugins
 * whose frontends the app loads (ADR 012). A plain object that
 * app/composition creates.
 */
export type PackagesFacade = {
  /** The enabled plugins, with what the signed-in user may see of them. */
  pluginFrontends(): Promise<readonly PluginFrontendView[]>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createPackagesFacade(rpc: RpcClient): PackagesFacade {
  const assembly = createPackagesAssembly(rpc);
  return {
    async pluginFrontends() {
      const plugins = await assembly.packagesService().pluginFrontends();
      return plugins.map((plugin) => ({
        id: plugin.id,
        version: plugin.version,
        entry: plugin.entry,
        navigation: plugin.navigation.map((entry) => ({
          label: entry.label,
          path: entry.path,
        })),
      }));
    },
  };
}
