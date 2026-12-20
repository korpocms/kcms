import { KcmsUiRoot } from "@kcms/ui/root/kcms-ui-root.tsx";
import type { ReactElement } from "react";
import { useLocale } from "../../core/i18n/public-api/locale";
import { DevelopmentSetupPage } from "./development-setup-page";

/**
 * The app: the root of the design system in the theme of the operating
 * system and the locale of the UI, around the current page.
 */
export default function App(): ReactElement {
  return (
    <KcmsUiRoot colorScheme="system" locale={useLocale()}>
      <DevelopmentSetupPage />
    </KcmsUiRoot>
  );
}
