import type { PluginFrontend } from "../model/plugin-frontend";
import type { PackagesGateway } from "../ports/packages-gateway";

/**
 * The plugins of the installation as the app sees them. The server
 * decides which plugins are enabled and which navigation entries the user
 * may see.
 */
export class PackagesService {
  constructor(private readonly gateway: PackagesGateway) {}

  pluginFrontends(): Promise<readonly PluginFrontend[]> {
    return this.gateway.pluginFrontends();
  }
}
