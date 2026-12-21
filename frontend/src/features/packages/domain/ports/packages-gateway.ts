import type { PluginFrontend } from "../model/plugin-frontend";

/**
 * The Packages operations of the API, which the data access layer
 * implements.
 */
export type PackagesGateway = {
  pluginFrontends(): Promise<readonly PluginFrontend[]>;
};
