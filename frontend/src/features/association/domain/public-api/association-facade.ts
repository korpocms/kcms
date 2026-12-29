import type { LegacyRpcClient } from "../../../../core/network/public-api/legacy-clients";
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
import type {
  AssociationSaveOutcome,
  AssociationSettings,
  AssociationSettingsDraft,
  AssociationSettingsProblem,
} from "../model/association-settings";

export type {
  AddressIssue,
  AddressListIssue,
  AssociationSaveOutcome,
  AssociationSettings,
  AssociationSettingsDraft,
  AssociationSettingsProblem,
};
export {
  addressIssues,
  MAX_ADDRESSES,
  MAX_NAME_LENGTH,
  nameIssue,
  normalizeAddress,
};

/**
 * The Association feature for the rest of the frontend: the name of the
 * association and the addresses of the installation. A plain object;
 * app/composition creates it and passes it to the feature's sections
 * through AssociationFacadeProvider. The name is public; reading and
 * saving the settings need association.settings.manage.
 */
export type AssociationFacade = {
  /** The name of the association, or null while none is set. */
  name(): Promise<string | null>;
  settings(): Promise<AssociationSettings>;
  /** Saves the name and the addresses, the main address first. */
  saveSettings(
    draft: AssociationSettingsDraft,
  ): Promise<AssociationSaveOutcome>;
  /** The origin this page was opened with, which the addresses must keep. */
  currentAddress(): string;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createAssociationFacade(
  rpc: LegacyRpcClient,
): AssociationFacade {
  const assembly = createAssociationAssembly(rpc);
  return {
    name: () => assembly.gateway().name(),
    settings: () => assembly.gateway().settings(),
    saveSettings: (draft) =>
      assembly.gateway().saveSettings({
        name: draft.name.trim(),
        addresses: draft.addresses.map((address) => address.trim()),
      }),
    currentAddress: () => assembly.gateway().currentAddress(),
  };
}
