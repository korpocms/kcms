import { AtomButton } from "../../design-system/atoms/button/atom-button.tsx";
import { AtomText } from "../../design-system/atoms/text/atom-text.tsx";
import { MolAccountMenu } from "../../design-system/molecules/account-menu/mol-account-menu.tsx";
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
 * navigation, the signed-in user by the name they are addressed by with a
 * menu to their profile and settings, the logout, and the page's content.
 */
export function ShellPage(props: {
  userName: string;
  callName: string;
  photoUrl?: string;
  navigation: readonly (NavigationListItem | NavigationListGroup)[];
  onProfile: () => void;
  onSettings: () => void;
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
          <MolAccountMenu
            name={props.userName}
            title={props.callName}
            detail={messages.accountHint}
            pictureUrl={props.photoUrl}
            label={messages.accountLabel}
            groups={[
              [
                {
                  id: messages.profile,
                  label: messages.profile,
                  onAction: props.onProfile,
                },
                {
                  id: messages.settings,
                  label: messages.settings,
                  onAction: props.onSettings,
                },
              ],
            ]}
          />
          <AtomButton
            label={messages.signOut}
            appearance="secondary"
            onPress={props.onSignOut}
          />
        </>
      }
      content={props.content}
    />
  );
}
