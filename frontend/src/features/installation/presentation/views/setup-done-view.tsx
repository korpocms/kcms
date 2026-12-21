import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { TemplateCenteredContent } from "../../../../design-system/templates/centered-content/template-centered-content.tsx";
import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { installationMessages } from "../messages/installation-messages";

/**
 * Shown once the first administrator exists: the setup is finished, and
 * the next step is the login.
 */
export function SetupDoneView(props: {
  onShowLogin: () => void;
}): ReactElement {
  const messages = useMessages(installationMessages).done;
  return (
    <TemplateCenteredContent
      content={
        <OrgEmptyState
          glyph={glyphs.check}
          title={messages.title}
          message={messages.message}
          action={{ label: messages.login, onPress: props.onShowLogin }}
        />
      }
    />
  );
}
