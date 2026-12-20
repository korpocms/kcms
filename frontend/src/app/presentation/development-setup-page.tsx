import { glyphs } from "@kcms/ui/icons/glyphs.ts";
import { OrgEmptyState } from "@kcms/ui/organisms/empty-state/org-empty-state.tsx";
import { TemplateCenteredContent } from "@kcms/ui/templates/centered-content/template-centered-content.tsx";
import type { ReactElement } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { appMessages } from "./messages/app-messages";

/**
 * The placeholder page of the app while it has no features: it shows that
 * the React app runs.
 */
export function DevelopmentSetupPage(): ReactElement {
  const messages = useMessages(appMessages).developmentSetup;
  return (
    <TemplateCenteredContent
      content={
        <OrgEmptyState
          glyph={glyphs.check}
          title={messages.title}
          message={messages.message}
        />
      }
    />
  );
}
