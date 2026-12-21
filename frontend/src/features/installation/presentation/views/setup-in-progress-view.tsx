import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { TemplateCenteredContent } from "../../../../design-system/templates/centered-content/template-centered-content.tsx";
import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { installationMessages } from "../messages/installation-messages";

/**
 * Shown while someone else holds the claim: the setup is running in
 * another browser, and this one learns nothing more about it (ADR 025).
 */
export function SetupInProgressView(): ReactElement {
  const messages = useMessages(installationMessages).inProgress;
  return (
    <TemplateCenteredContent
      content={
        <OrgEmptyState
          glyph={glyphs.info}
          title={messages.title}
          message={messages.message}
        />
      }
    />
  );
}
