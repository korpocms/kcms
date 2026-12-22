import { AtomButton } from "../../design-system/atoms/button/atom-button.tsx";
import { AtomText } from "../../design-system/atoms/text/atom-text.tsx";
import {
  type NavigationListGroup,
  type NavigationListItem,
  OrgNavigationList,
} from "../../design-system/organisms/navigation-list/org-navigation-list.tsx";
import { TemplateAppShell } from "../../design-system/templates/app-shell/template-app-shell.tsx";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { appMessages } from "./messages/app-messages";

/**
 * The frame of every page for signed-in users: the app's name, the
 * navigation, the signed-in user with the logout, and the page's content.
 */
export function ShellPage(props: {
  userName: string;
  navigation: readonly (NavigationListItem | NavigationListGroup)[];
  onSignOut: () => void;
  content: ReactNode;
}): ReactElement {
  const messages = useMessages(appMessages).shell;
  return (
    <TemplateAppShell
      brand={<AtomText text={messages.productName} font="label" />}
      navigation={
        <OrgNavigationList
          label={messages.navigationLabel}
          items={props.navigation}
        />
      }
      actions={
        <>
          <AtomText text={props.userName} font="body-small" color="muted" />
          <AtomButton
            label={messages.signOut}
            appearance="quiet"
            onPress={props.onSignOut}
          />
        </>
      }
      content={props.content}
    />
  );
}
