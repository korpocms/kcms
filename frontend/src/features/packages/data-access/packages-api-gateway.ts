import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { PluginFrontend } from "../domain/model/plugin-frontend";
import type { PackagesGateway } from "../domain/ports/packages-gateway";
import type { components, operations } from "./packages-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type ApiPluginFrontendList = components["schemas"]["PluginFrontendList"];

/**
 * The PackagesGateway on the Packages operations of the API (ADR 012).
 */
export function createPackagesApiGateway(rpc: RpcClient): PackagesGateway {
  return {
    async pluginFrontends(): Promise<readonly PluginFrontend[]> {
      const body: Body<"v1/packages.plugins.frontend"> = {};
      const list = await rpc.call<ApiPluginFrontendList>(
        "v1/packages.plugins.frontend",
        body,
      );
      return list.plugins.map((plugin) => ({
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
