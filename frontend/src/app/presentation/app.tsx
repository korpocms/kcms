import { KcmsUiRoot } from "../../design-system/root/kcms-ui-root.tsx";
import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { type ReactElement, useEffect } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { useLocale } from "../../core/i18n/public-api/locale";
import { useAssociationName } from "../../features/association/presentation/entry/association-name";
import { type ColorSchemeStore, useColorScheme } from "./color-scheme";
import { navigateWith } from "./in-app-navigation";
import { appMessages } from "./messages/app-messages";
import type { createAppRouter } from "./router";

/**
 * The app: the root of the design system in the theme the user chose and
 * the locale of the UI, around the routes, with the query
 * cache of the view models. Links within the app move through the router,
 * so what is loaded and running stays (ADR 050). The browser tab is titled with the name of
 * the association while one is set.
 */
export function App(props: {
  router: ReturnType<typeof createAppRouter>;
  queryClient: QueryClient;
  colorScheme: ColorSchemeStore;
}): ReactElement {
  return (
    <KcmsUiRoot
      colorScheme={useColorScheme(props.colorScheme)}
      locale={useLocale()}
      navigate={navigateWith(props.router)}
    >
      <QueryClientProvider client={props.queryClient}>
        <AssociationDocumentTitle />
        <RouterProvider router={props.router} />
      </QueryClientProvider>
    </KcmsUiRoot>
  );
}

/**
 * Titles the browser tab with the name of the association, or with the
 * product name while it loads, while none is set, and when it could not
 * be loaded. It follows a save of the general settings right away.
 */
function AssociationDocumentTitle(): null {
  const title = useAssociationName(
    useMessages(appMessages).shell.documentTitle,
  );
  useEffect(() => {
    document.title = title;
  }, [title]);
  return null;
}
