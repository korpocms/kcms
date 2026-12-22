import type { ReactElement } from "react";
import { useLoginViewModel } from "../view-models/use-login-view-model";
import { LoginView } from "../views/login-view";
import { useAccessFacade } from "./access-facade-context";

/**
 * The login screen. onSignedIn is called once the new session is in the
 * query cache, so the app can leave the screen. registerHref leads to the
 * registration, forgotHref to the form for a forgotten password.
 */
export function LoginScreen(props: {
  onSignedIn: () => void;
  registerHref: string;
  forgotHref: string;
}): ReactElement {
  const viewModel = useLoginViewModel(useAccessFacade(), props.onSignedIn);
  return (
    <LoginView
      state={viewModel.state}
      onEmailChange={viewModel.onEmailChange}
      onPasswordChange={viewModel.onPasswordChange}
      onSubmit={viewModel.onSubmit}
      registerHref={props.registerHref}
      forgotHref={props.forgotHref}
    />
  );
}
