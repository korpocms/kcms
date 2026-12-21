import type { ReactElement } from "react";
import { RegistrationScreen } from "../../features/registration/presentation/entry/registration-screen";

/** The address of the login. */
const LOGIN_HREF = "/app/login";

/**
 * The registration for visitors at /app/register.
 */
export function RegisterRoute(): ReactElement {
  return <RegistrationScreen loginHref={LOGIN_HREF} />;
}
