import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  ChangeSlugOutcome,
  NavigationEntry,
  SaveNavigationOutcome,
  SaveSettingsOutcome,
  SiteSettings,
} from "../model/site";

/**
 * The operations of the API for the whole public site and the addresses
 * of its pages, which the data access layer implements.
 */
export type SiteGateway = {
  navigation(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly NavigationEntry[]>>;
  saveNavigation(
    entries: readonly NavigationEntry[],
  ): Promise<SaveNavigationOutcome>;
  settings(signal: AbortSignal): Promise<RequestResult<SiteSettings>>;
  saveSettings(settings: SiteSettings): Promise<SaveSettingsOutcome>;
  changeSlug(pageId: string, slug: string): Promise<ChangeSlugOutcome>;
};
