import type { ReactElement, ReactNode } from "react";
import { UNSAFE_PortalProvider } from "react-aria/PortalProvider";
// Allowed: I18nProvider and the portal provider. Forbidden: Button.
import { Button, I18nProvider } from "react-aria-components";

export function UiRoot(props: { children: ReactNode }): ReactElement {
  return (
    <I18nProvider locale="de-DE">
      <UNSAFE_PortalProvider getContainer={() => null}>
        <Button>{props.children}</Button>
      </UNSAFE_PortalProvider>
    </I18nProvider>
  );
}
