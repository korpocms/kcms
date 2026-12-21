/**
 * An enabled plugin as the app loads it (ADR 012): the URL of its
 * frontend entry module, or null without a frontend, and the navigation
 * entries the signed-in user may see. Navigation paths are below /app,
 * such as "/plugins/example".
 */
export type PluginFrontendView = {
  readonly id: string;
  readonly version: string;
  readonly entry: string | null;
  readonly navigation: readonly {
    readonly label: string;
    readonly path: string;
  }[];
};
