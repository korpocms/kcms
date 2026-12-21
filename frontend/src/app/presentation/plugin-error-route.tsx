import type { ReactElement } from "react";
import { PluginProblem } from "./plugin-problem";

/**
 * The error boundary of a plugin page: shown when the page throws while
 * rendering or loading, inside the app shell, which keeps working
 * (ADR 012).
 */
export function PluginErrorRoute(): ReactElement {
  return <PluginProblem problem="failed" />;
}
