import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { type ReactElement, useState } from "react";
import { PasswordLinkScreen } from "../../features/access/presentation/entry/password-link-screen";
import { CookiesRefusedPage } from "./cookies-refused-page";
import { takeLinkToken } from "./link-token";

const password = getRouteApi("/password");

/** The form that sends a new password link. */
const FORGOT_HREF = "/app/password/forgot";

/**
 * The page of a password link at /app/password#<token>. It reads the
 * token from the address once and removes it there; after the password is
 * set, the user is signed in and sees the overview.
 */
export function PasswordRoute(): ReactElement {
  const { cookies } = password.useRouteContext();
  const [token] = useState(takeLinkToken);
  const navigate = useNavigate();
  const showOverview = (): void => {
    void navigate({ to: "/" });
  };
  switch (cookies) {
    case "refused":
      return <CookiesRefusedPage />;
    case "kept":
      return (
        <PasswordLinkScreen
          token={token}
          onSignedIn={showOverview}
          forgotHref={FORGOT_HREF}
        />
      );
  }
}
