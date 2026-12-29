import type {
  AssociationSaveOutcome,
  AssociationSettings,
  AssociationSettingsDraft,
  FaviconUploadOutcome,
} from "../model/association-settings";

/**
 * The Association operations of the API and the address of the open
 * page, which the data access layer implements.
 */
export type AssociationGateway = {
  /** The public name of the association, or null while none is set. */
  name(): Promise<string | null>;
  settings(): Promise<AssociationSettings>;
  saveSettings(
    draft: AssociationSettingsDraft,
  ): Promise<AssociationSaveOutcome>;
  /** Replaces the favicon with the image, prepared as a small PNG. */
  uploadFavicon(file: Blob): Promise<FaviconUploadOutcome>;
  /** Removes the favicon; without one, it succeeds too. */
  removeFavicon(): Promise<AssociationSettings>;
  /** The address of the favicon in the version of the settings. */
  faviconUrl(version: string): string;
  /** The origin this page was opened with, such as https://verein.example. */
  currentAddress(): string;
};
