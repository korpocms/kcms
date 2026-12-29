import type { ReactElement, ReactNode } from "react";
import { useFaviconViewModel } from "../view-models/use-favicon-view-model";
import { useGeneralSettingsViewModel } from "../view-models/use-general-settings-view-model";
import { FaviconView } from "../views/favicon-view";
import {
  GeneralSettingsView,
  useGeneralSettingsIntro,
} from "../views/general-settings-view";
import { useAssociationFacade } from "./association-facade-context";

/**
 * The general settings as a section of the host's settings page: the
 * name of the association, the addresses of the installation, and below
 * their form the favicon, which is saved on its own. Needs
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
  const facade = useAssociationFacade();
  const general = useGeneralSettingsViewModel(facade);
  const favicon = useFaviconViewModel(facade);
  return (
    <>
      <GeneralSettingsView {...general} />
      <FaviconView {...favicon} />
    </>
  );
}
