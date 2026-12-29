import type { ReactElement } from "react";
import { useNavigationViewModel } from "../view-models/use-navigation-view-model";
import { useSiteSettingsViewModel } from "../view-models/use-site-settings-view-model";
import { NavigationView } from "../views/navigation-view";
import { SiteSettingsView } from "../views/site-settings-view";
import { useWebsiteFacade } from "./website-facade-context";

/** The editor of the navigation of the public pages. Needs website.publish. */
export function NavigationScreen(props: { onBack: () => void }): ReactElement {
  return (
    <NavigationView
      {...useNavigationViewModel(useWebsiteFacade())}
      onBack={props.onBack}
    />
  );
}

/** The settings of the public site. Needs website.publish. */
export function SiteSettingsScreen(props: {
  onBack: () => void;
}): ReactElement {
  return (
    <SiteSettingsView
      {...useSiteSettingsViewModel(useWebsiteFacade())}
      onBack={props.onBack}
    />
  );
}
