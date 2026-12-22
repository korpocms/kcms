import type { ReactElement, ReactNode } from "react";
import { useMailSettingsViewModel } from "../view-models/use-mail-settings-view-model";
import {
  MailSettingsView,
  useMailSettingsIntro,
} from "../views/mail-settings-view";
import { useSystemFacade } from "./system-facade-context";

/**
 * The mail settings as a section of the host's settings page (ADR 031):
 * its title, description, and fields. Needs system.mail.manage; the host
 * places it only for users who hold it.
 */
export function useMailSettingsSection(): {
  readonly title: string;
  readonly description: string;
  readonly fields: ReactNode;
} {
  return { ...useMailSettingsIntro(), fields: <MailSettingsSection /> };
}

function MailSettingsSection(): ReactElement {
  const viewModel = useMailSettingsViewModel(useSystemFacade());
  return <MailSettingsView {...viewModel} />;
}
