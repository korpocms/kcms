import { glyphs } from "../../design-system/icons/glyphs.ts";
import { OrgEmptyState } from "../../design-system/organisms/empty-state/org-empty-state.tsx";
import { TemplateCenteredContent } from "../../design-system/templates/centered-content/template-centered-content.tsx";
import type { ReactElement } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { appMessages } from "./messages/app-messages";

/**
 * Why a page cannot be shown: the API failed, or there is no page at the
 * address.
 */
export type Problem = "failed" | "not-found" | "not-found-signed-out";

/**
 * The page shown instead of another one that cannot be shown, with the
 * action that most likely helps: trying again, going to the overview, or
 * logging in, as the page may be visible only to members.
 */
export function ProblemPage(props: {
  problem: Problem;
  onAction: () => void;
}): ReactElement {
  const messages = useMessages(appMessages);
  switch (props.problem) {
    case "failed":
      return (
        <TemplateCenteredContent
          content={
            <OrgEmptyState
              glyph={glyphs.alertCircle}
              title={messages.failed.title}
              message={messages.failed.message}
              action={{ label: messages.failed.retry, onPress: props.onAction }}
            />
          }
        />
      );
    case "not-found":
      return (
        <TemplateCenteredContent
          content={
            <OrgEmptyState
              glyph={glyphs.info}
              title={messages.notFound.title}
              message={messages.notFound.message}
              action={{
                label: messages.notFound.home,
                onPress: props.onAction,
              }}
            />
          }
        />
      );
    case "not-found-signed-out":
      return (
        <TemplateCenteredContent
          content={
            <OrgEmptyState
              glyph={glyphs.info}
              title={messages.notFound.title}
              message={messages.notFound.signedOutMessage}
              action={{
                label: messages.notFound.logIn,
                onPress: props.onAction,
              }}
            />
          }
        />
      );
  }
}
