import type { ReactElement } from "react";
import { ForgotPasswordScreen } from "../../features/access/presentation/entry/forgot-password-screen";

/** The login, to go back to. */
const LOGIN_HREF = "/app/login";

/**
 * The form "Passwort vergessen" at /app/password/forgot, which mails a
 * reset link (ADR 030). It needs no session and no cookie.
 */
export function ForgotPasswordRoute(): ReactElement {
  return <ForgotPasswordScreen loginHref={LOGIN_HREF} />;
}
