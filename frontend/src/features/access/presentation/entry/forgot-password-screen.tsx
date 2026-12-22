import type { ReactElement } from "react";
import { useForgotPasswordViewModel } from "../view-models/use-forgot-password-view-model";
import { ForgotPasswordView } from "../views/forgot-password-view";
import { useAccessFacade } from "./access-facade-context";

/**
 * The form "Passwort vergessen", which mails a reset link. loginHref
 * leads back to the login.
 */
export function ForgotPasswordScreen(props: {
  loginHref: string;
}): ReactElement {
  const viewModel = useForgotPasswordViewModel(useAccessFacade());
  return (
    <ForgotPasswordView
      state={viewModel.state}
      loginHref={props.loginHref}
      onEmailChange={viewModel.onEmailChange}
      onSubmit={viewModel.onSubmit}
    />
  );
}
