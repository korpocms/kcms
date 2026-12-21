// Allowed: a page that returns a template with texts from messages.
import type { ReactElement } from "react";
import { AtomChip } from "../../design-system/atoms/chip/atom-chip.tsx";
import { TemplatePage } from "../../design-system/templates/page/template-page.tsx";
import { appMessages } from "./messages/app-messages";

export function WelcomePage(): ReactElement {
  return (
    <TemplatePage
      content={<AtomChip label={appMessages.welcome} tone="neutral" />}
    />
  );
}
