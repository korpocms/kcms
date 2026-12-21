import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import { createKartellverbandAssembly } from "../internal/assembly/kartellverband-assembly";

/**
 * The KV section of a member's profile: the number, the link to the
 * member's page in the KV's internal area, both null without a number,
 * and whether the caller may change the number.
 */
export type KvProfileView = {
  readonly kvNumber: string | null;
  readonly link: string | null;
  readonly canEdit: boolean;
};

/**
 * The section, or that the caller may not see it, such as a Fux on his
 * own profile without kartellverband.own.view.
 */
export type KvProfileResult =
  | { readonly kind: "visible"; readonly profile: KvProfileView }
  | { readonly kind: "hidden" };

/**
 * How saving a number ended: saved, or refused because it is malformed or
 * another member has it.
 */
export type KvSaveResult =
  | { readonly kind: "saved"; readonly profile: KvProfileView }
  | { readonly kind: "malformed" }
  | { readonly kind: "taken" };

/**
 * The Kartellverband feature for the rest of the frontend: the KV section
 * of the profile page (ADR 036). A plain object; app/composition creates
 * it and passes it to the section through KartellverbandFacadeProvider.
 */
export type KartellverbandFacade = {
  profile(memberId: string): Promise<KvProfileResult>;
  /** Saves the number; an empty one removes it. */
  saveProfile(memberId: string, kvNumber: string): Promise<KvSaveResult>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createKartellverbandFacade(
  rpc: RpcClient,
): KartellverbandFacade {
  const assembly = createKartellverbandAssembly(rpc);
  return {
    profile: (memberId) => assembly.gateway().profile(memberId),
    saveProfile: (memberId, kvNumber) => {
      const trimmed = kvNumber.trim();
      return assembly
        .gateway()
        .saveProfile(memberId, trimmed === "" ? null : trimmed);
    },
  };
}
