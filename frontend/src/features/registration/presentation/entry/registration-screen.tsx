import type { ReactElement } from "react";
import { useRegistrationViewModel } from "../view-models/use-registration-view-model";
import { RegistrationView } from "../views/registration-view";
import { useRegistrationFacade } from "./registration-facade-context";

/**
 * The registration form for visitors. loginHref leads back to the login.
 */
export function RegistrationScreen(props: { loginHref: string }): ReactElement {
  const viewModel = useRegistrationViewModel(useRegistrationFacade());
  return <RegistrationView {...viewModel} loginHref={props.loginHref} />;
}
