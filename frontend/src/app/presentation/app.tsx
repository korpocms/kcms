import { KcmsUiRoot } from "../../design-system/root/kcms-ui-root.tsx";
import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { useLocale } from "../../core/i18n/public-api/locale";
import type { createAppRouter } from "./router";

/**
 * The app: the root of the design system in the theme of the operating
 * system and the locale of the UI, around the routes, with the query
 * cache of the view models.
 */
export function App(props: {
  router: ReturnType<typeof createAppRouter>;
  queryClient: QueryClient;
}): ReactElement {
  return (
    <KcmsUiRoot colorScheme="system" locale={useLocale()}>
      <QueryClientProvider client={props.queryClient}>
        <RouterProvider router={props.router} />
      </QueryClientProvider>
    </KcmsUiRoot>
  );
}
