import { getRouteApi, useNavigate } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { LoginScreen } from "../../features/access/presentation/entry/login-screen";
import { afterLogin } from "./addresses";
import { CookiesRefusedPage } from "./cookies-refused-page";

const login = getRouteApi("/login");

/** The address of the registration. */
const REGISTER_HREF = "/app/register";

/** The form that sends a reset link. */
const FORGOT_HREF = "/app/password/forgot";

/**
 * The login at /app/login. After signing in it leads to the address it
 * was opened for, a page of the app or a public one, or to the overview.
 */
export function LoginRoute(): ReactElement {
  const { cookies } = login.useRouteContext();
  const { next } = login.useSearch();
  const navigate = useNavigate();
  const showOverview = (): void => {
    void navigate(afterLogin(next));
  };
  switch (cookies) {
    case "refused":
      return <CookiesRefusedPage />;
    case "kept":
      return (
        <LoginScreen
          onSignedIn={showOverview}
          registerHref={REGISTER_HREF}
          forgotHref={FORGOT_HREF}
        />
      );
  }
}
