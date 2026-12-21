import { getRouteApi } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { PluginProblem } from "./plugin-problem";

const shell = getRouteApi("/shell");
const pluginPage = getRouteApi("/shell/plugins/$pluginId/$");

/**
 * A page of a plugin at /app/plugins/<id>/<path>, as the plugin
 * registered it, or why it cannot be shown.
 */
export function PluginRoute(): ReactElement {
  const { plugins } = shell.useRouteContext();
  const { pluginId, _splat } = pluginPage.useParams();
  const lookup = plugins.page(pluginId, _splat);
  switch (lookup.kind) {
    case "page": {
      const Page = lookup.page;
      return <Page />;
    }
    case "failed":
    case "needs-built-app":
    case "not-found":
      return <PluginProblem problem={lookup.kind} />;
  }
}
