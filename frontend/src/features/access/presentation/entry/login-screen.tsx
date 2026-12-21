import type { ReactElement } from "react";
import { useLoginViewModel } from "../view-models/use-login-view-model";
import { LoginView } from "../views/login-view";
import { useAccessFacade } from "./access-facade-context";

/**
 * The login screen. onSignedIn is called once the new session is in the
 * query cache, so the app can leave the screen.
 */
export function LoginScreen(props: { onSignedIn: () => void }): ReactElement {
  const viewModel = useLoginViewModel(useAccessFacade(), props.onSignedIn);
  return (
    <LoginView
      state={viewModel.state}
      onEmailChange={viewModel.onEmailChange}
      onPasswordChange={viewModel.onPasswordChange}
      onSubmit={viewModel.onSubmit}
    />
  );
}
