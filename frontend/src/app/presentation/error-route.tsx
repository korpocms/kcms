import { useRouter } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { ProblemPage } from "./problem-page";

/**
 * Shown when a route fails, such as when the API cannot be reached to
 * check the session. Trying again reloads the routes.
 */
export function ErrorRoute(): ReactElement {
  const router = useRouter();
  const retry = (): void => {
    void router.invalidate();
  };
  return <ProblemPage problem="failed" onAction={retry} />;
}
