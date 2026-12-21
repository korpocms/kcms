import { useNavigate } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { LoginScreen } from "../../features/access/presentation/entry/login-screen";

/**
 * The login at /app/login. After signing in it shows the overview.
 */
export function LoginRoute(): ReactElement {
  const navigate = useNavigate();
  const showOverview = (): void => {
    void navigate({ to: "/" });
  };
  return <LoginScreen onSignedIn={showOverview} />;
}
