import { getRouteApi, useNavigate } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { SetupScreen } from "../../features/installation/presentation/entry/setup-screen";
import { CookiesRefusedPage } from "./cookies-refused-page";

const setup = getRouteApi("/setup");

/**
 * The setup at /app/setup. Once it is finished, it leads to the login.
 */
export function SetupRoute(): ReactElement {
  const { cookies } = setup.useRouteContext();
  const navigate = useNavigate();
  const showLogin = (): void => {
    void navigate({ to: "/login" });
  };
  switch (cookies) {
    case "refused":
      return <CookiesRefusedPage />;
    case "kept":
      return <SetupScreen onShowLogin={showLogin} />;
  }
}
