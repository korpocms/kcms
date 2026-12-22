import type { ReactElement } from "react";
import { usePasswordLinkViewModel } from "../view-models/use-password-link-view-model";
import { PasswordLinkView } from "../views/password-link-view";
import { useAccessFacade } from "./access-facade-context";

/**
 * The page a password link leads to. token is the fragment of the link,
 * which the app has already removed from the address. onSignedIn is
 * called once the new session is in the query cache; forgotHref leads to
 * the form that sends a new link.
 */
export function PasswordLinkScreen(props: {
  token: string;
  onSignedIn: () => void;
  forgotHref: string;
}): ReactElement {
  const viewModel = usePasswordLinkViewModel(
    useAccessFacade(),
    props.token,
    props.onSignedIn,
  );
  return (
    <PasswordLinkView
      state={viewModel.state}
      forgotHref={props.forgotHref}
      onPasswordChange={viewModel.onPasswordChange}
      onRevealChange={viewModel.onRevealChange}
      onSubmit={viewModel.onSubmit}
    />
  );
}
