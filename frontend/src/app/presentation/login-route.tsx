import { getRouteApi, useNavigate } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { LoginScreen } from "../../features/access/presentation/entry/login-screen";
import { CookiesRefusedPage } from "./cookies-refused-page";

const login = getRouteApi("/login");

/** The address of the registration. */
const REGISTER_HREF = "/app/register";

/**
 * The login at /app/login. After signing in it shows the overview.
 */
export function LoginRoute(): ReactElement {
  const { cookies } = login.useRouteContext();
  const navigate = useNavigate();
  const showOverview = (): void => {
    void navigate({ to: "/" });
  };
  switch (cookies) {
    case "refused":
      return <CookiesRefusedPage />;
    case "kept":
      return (
        <LoginScreen onSignedIn={showOverview} registerHref={REGISTER_HREF} />
      );
  }
}
