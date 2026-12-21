import { useNavigate } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { ProblemPage } from "./problem-page";

/**
 * Shown for an address below /app/ that no route matches.
 */
export function NotFoundRoute(): ReactElement {
  const navigate = useNavigate();
  const goHome = (): void => {
    void navigate({ to: "/" });
  };
  return <ProblemPage problem="not-found" onAction={goHome} />;
}
