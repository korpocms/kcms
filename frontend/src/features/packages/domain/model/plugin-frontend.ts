/**
 * What the app needs to load an enabled plugin's frontend (ADR 012): its
 * version, the URL of its entry module, or null without a frontend, and
 * the navigation entries the user may see, with paths below /app.
 */
export type PluginFrontend = {
  readonly id: string;
  readonly version: string;
  readonly entry: string | null;
  readonly navigation: readonly PluginNavigationEntry[];
};

export type PluginNavigationEntry = {
  readonly label: string;
  readonly path: string;
};
