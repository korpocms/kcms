import { MolBrand } from "../../design-system/molecules/brand/mol-brand.tsx";
import { MolAccountMenu } from "../../design-system/molecules/account-menu/mol-account-menu.tsx";
import {
  type NavigationListGroup,
  type NavigationListItem,
  OrgNavigationList,
} from "../../design-system/organisms/navigation-list/org-navigation-list.tsx";
import { TemplateAppShell } from "../../design-system/templates/app-shell/template-app-shell.tsx";
import { type ReactElement, type ReactNode, useState } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { appMessages } from "./messages/app-messages";
import { homeHref } from "./navigation";
import type { TransferNoticeState } from "./transfer-notice";

/**
 * The frame of every page for signed-in users: brandName, the name of
 * the association or the app's own, beside its first letter and above the
 * app's own name, cut off with an ellipsis when long and leading to the
 * app's start page, the
 * navigation, the signed-in user by the name they are addressed by with a
 * menu to their profile, their settings, and the logout, and the page's
 * content. search, the global search, sits between the name and the
 * navigation, in the sidebar or, on a phone, in the menu that also holds
 * the navigation and the account; menuBadgeLabel names its button while
 * something waits in it. While transferNotice is shown, a notice says that
 * an upload or a download keeps the page waiting.
 */
export function ShellPage(props: {
  brandName: string;
  userName: string;
  callName: string;
  photoUrl?: string;
  menuBadgeLabel?: string;
  navigation: readonly (NavigationListItem | NavigationListGroup)[];
  onProfile: () => void;
  onSettings: () => void;
  onSignOut: () => void;
  transferNotice: TransferNoticeState;
  search: ReactNode;
  content: ReactNode;
}): ReactElement {
  const messages = useMessages(appMessages).shell;
  const [isMenuOpen, setMenuOpen] = useState(false);
  // The profile and the settings open inside the app, so the menu closes
  // first; otherwise it would stay open over the new page.
  const closingMenu =
    (action: () => void): (() => void) =>
    () => {
      setMenuOpen(false);
      action();
    };
  return (
    <TemplateAppShell
      brand={
        <MolBrand
          name={props.brandName}
          href={homeHref}
          detail={messages.productName}
        />
      }
      search={props.search}
      navigation={
        <OrgNavigationList
          label={messages.navigationLabel}
          items={props.navigation}
        />
      }
      actions={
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
                onAction: closingMenu(props.onProfile),
              },
              {
                id: messages.settings,
                label: messages.settings,
                onAction: closingMenu(props.onSettings),
              },
            ],
            [
              {
                id: messages.signOut,
                label: messages.signOut,
                onAction: closingMenu(props.onSignOut),
              },
            ],
          ]}
        />
      }
      content={props.content}
      notice={noticeText(props.transferNotice, messages)}
      menu={{
        label: messages.menu,
        closeLabel: messages.closeMenu,
        badgeLabel: props.menuBadgeLabel,
        isOpen: isMenuOpen,
        onOpenChange: setMenuOpen,
      }}
    />
  );
}

function noticeText(
  state: TransferNoticeState,
  messages: (typeof appMessages)["de-DE"]["shell"],
): string | undefined {
  switch (state) {
    case "shown":
      return messages.transferNotice;
    case "hidden":
      return undefined;
  }
}
