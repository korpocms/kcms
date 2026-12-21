import { glyphs } from "../../design-system/icons/glyphs.ts";
import { OrgEmptyState } from "../../design-system/organisms/empty-state/org-empty-state.tsx";
import { TemplateCenteredContent } from "../../design-system/templates/centered-content/template-centered-content.tsx";
import type { ReactElement } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { appMessages } from "./messages/app-messages";

/**
 * Shown instead of the setup and the login when the browser refuses
 * their Secure cookies, so nobody starts a step that cannot succeed. The
 * public pages need no cookie and keep working.
 */
export function CookiesRefusedPage(): ReactElement {
  const messages = useMessages(appMessages).cookiesRefused;
  return (
    <TemplateCenteredContent
      content={
        <OrgEmptyState
          glyph={glyphs.alertCircle}
          title={messages.title}
          message={messages.message}
        />
      }
    />
  );
}
