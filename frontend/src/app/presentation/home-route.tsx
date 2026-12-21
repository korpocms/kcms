import { glyphs } from "../../design-system/icons/glyphs.ts";
import { OrgEmptyState } from "../../design-system/organisms/empty-state/org-empty-state.tsx";
import { getRouteApi } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { appMessages } from "./messages/app-messages";

const shell = getRouteApi("/shell");

/**
 * The overview at /app/, inside the app shell. It greets the user until
 * features and plugins add their areas.
 */
export function HomeRoute(): ReactElement {
  const { user } = shell.useRouteContext();
  const messages = useMessages(appMessages).home;
  return (
    <OrgEmptyState
      glyph={glyphs.check}
      title={messages.title(user.displayName)}
      message={messages.message}
    />
  );
}
