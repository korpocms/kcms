import type {
  AssociationSaveOutcome,
  AssociationSettings,
  AssociationSettingsDraft,
} from "../model/association-settings";

/**
 * The Association operations of the API and the address of the open
 * page, which the data access layer implements.
 */
export type AssociationGateway = {
  settings(): Promise<AssociationSettings>;
  saveSettings(
    draft: AssociationSettingsDraft,
  ): Promise<AssociationSaveOutcome>;
  /** The origin this page was opened with, such as https://verein.example. */
  currentAddress(): string;
};
