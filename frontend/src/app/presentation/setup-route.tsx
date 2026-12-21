import { useNavigate } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { SetupScreen } from "../../features/installation/presentation/entry/setup-screen";

/**
 * The setup at /app/setup. Once it is finished, it leads to the login.
 */
export function SetupRoute(): ReactElement {
  const navigate = useNavigate();
  const showLogin = (): void => {
    void navigate({ to: "/login" });
  };
  return <SetupScreen onShowLogin={showLogin} />;
}
