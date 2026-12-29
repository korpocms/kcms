import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createAssociationAssembly } from "../internal/assembly/association-assembly";
import {
  type AddressIssue,
  type AddressListIssue,
  addressIssues,
  MAX_ADDRESSES,
  MAX_NAME_LENGTH,
  nameIssue,
  normalizeAddress,
} from "../internal/association-rules";
import {
  ASSOCIATION_THEMES,
  type AssociationSaveOutcome,
  type AssociationSettings,
  type AssociationSettingsDraft,
  type AssociationSettingsProblem,
  type AssociationTheme,
  type FaviconUploadOutcome,
} from "../model/association-settings";

export type {
  AddressIssue,
  AddressListIssue,
  AssociationSaveOutcome,
  AssociationSettings,
  AssociationSettingsDraft,
  AssociationSettingsProblem,
  AssociationTheme,
  FaviconUploadOutcome,
};
export {
  ASSOCIATION_THEMES,
  addressIssues,
  MAX_ADDRESSES,
  MAX_NAME_LENGTH,
  nameIssue,
  normalizeAddress,
};

/**
 * The Association feature for the rest of the frontend: the name of the
 * association, the addresses and the colour theme of the installation,
 * and its favicon. A plain object;
 * app/composition creates it and passes it to the feature's sections
 * through AssociationFacadeProvider. The name is public; reading and
 * saving the settings need association.settings.manage. A read runs until
 * its signal cancels it.
 */
export type AssociationFacade = {
  /** The name of the association, or null while none is set. */
  name(signal: AbortSignal): Promise<RequestResult<string | null>>;
  settings(signal: AbortSignal): Promise<RequestResult<AssociationSettings>>;
  /** Saves the name, the addresses, the main address first, and the theme. */
  saveSettings(
    draft: AssociationSettingsDraft,
  ): Promise<AssociationSaveOutcome>;
  /** Replaces the favicon with the image, which is saved at once. */
  uploadFavicon(file: Blob): Promise<FaviconUploadOutcome>;
  /** Removes the favicon; without one, it succeeds too. */
  removeFavicon(): Promise<RequestResult<AssociationSettings>>;
  /** The address of the favicon in the version of the settings. */
  faviconUrl(version: string): string;
  /** The origin this page was opened with, which the addresses must keep. */
  currentAddress(): string;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createAssociationFacade(rpc: RpcClient): AssociationFacade {
  const assembly = createAssociationAssembly(rpc);
  return {
    name: (signal) => assembly.gateway().name(signal),
    settings: (signal) => assembly.gateway().settings(signal),
    saveSettings: (draft) =>
      assembly.gateway().saveSettings({
        name: draft.name.trim(),
        addresses: draft.addresses.map((address) => address.trim()),
        theme: draft.theme,
      }),
    uploadFavicon: (file) => assembly.gateway().uploadFavicon(file),
    removeFavicon: () => assembly.gateway().removeFavicon(),
    faviconUrl: (version) => assembly.gateway().faviconUrl(version),
    currentAddress: () => assembly.gateway().currentAddress(),
  };
}
