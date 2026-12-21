import { glyphs } from "../../design-system/icons/glyphs.ts";
import { OrgEmptyState } from "../../design-system/organisms/empty-state/org-empty-state.tsx";
import type { ReactElement } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { appMessages } from "./messages/app-messages";

/**
 * Why a plugin page cannot be shown: the plugin failed to load or to
 * render, plugins need the built app because the page runs on the Vite
 * dev server, or the plugin has no page at the address.
 */
export type PluginProblemKind = "failed" | "needs-built-app" | "not-found";

/**
 * Shown inside the app shell instead of a plugin page that cannot be
 * shown. The rest of the app keeps working (ADR 012).
 */
export function PluginProblem(props: {
  problem: PluginProblemKind;
}): ReactElement {
  const messages = useMessages(appMessages).plugin;
  switch (props.problem) {
    case "failed":
      return (
        <OrgEmptyState
          glyph={glyphs.alertCircle}
          title={messages.failed.title}
          message={messages.failed.message}
        />
      );
    case "needs-built-app":
      return (
        <OrgEmptyState
          glyph={glyphs.info}
          title={messages.needsBuiltApp.title}
          message={messages.needsBuiltApp.message}
        />
      );
    case "not-found":
      return (
        <OrgEmptyState
          glyph={glyphs.info}
          title={messages.notFound.title}
          message={messages.notFound.message}
        />
      );
  }
}
