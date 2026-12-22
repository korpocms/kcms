import type { ReactElement, ReactNode } from "react";
import { useGeneralSettingsViewModel } from "../view-models/use-general-settings-view-model";
import {
  GeneralSettingsView,
  useGeneralSettingsIntro,
} from "../views/general-settings-view";
import { useAssociationFacade } from "./association-facade-context";

/**
 * The general settings as a section of the host's settings page: the
 * name of the association and the addresses of the installation. Needs
 * association.settings.manage; the host places it only for users who
 * hold it.
 */
export function useGeneralSettingsSection(): {
  readonly title: string;
  readonly description: string;
  readonly fields: ReactNode;
} {
  return { ...useGeneralSettingsIntro(), fields: <GeneralSettingsSection /> };
}

function GeneralSettingsSection(): ReactElement {
  const viewModel = useGeneralSettingsViewModel(useAssociationFacade());
  return <GeneralSettingsView {...viewModel} />;
}
