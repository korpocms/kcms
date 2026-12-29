import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../../core/result/public-api/request-result";
import { createKartellverbandAssembly } from "../internal/assembly/kartellverband-assembly";

/**
 * The KV section of a member's profile: the number, null without one,
 * and whether the caller may change the number.
 */
export type KvProfileView = {
  readonly kvNumber: string | null;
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
 * How saving a number ended: saved, refused because it is malformed or
 * another member has it, or a failed request.
 */
export type KvSaveResult =
  | { readonly kind: "saved"; readonly profile: KvProfileView }
  | { readonly kind: "malformed" }
  | { readonly kind: "taken" }
  | RequestFailure;

/**
 * The Kartellverband feature for the rest of the frontend: the KV section
 * of the profile page (ADR 036). A plain object; app/composition creates
 * it and passes it to the section through KartellverbandFacadeProvider.
 */
export type KartellverbandFacade = {
  /** The section of the member, until signal cancels it. */
  profile(
    memberId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<KvProfileResult>>;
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
    profile: (memberId, signal) => assembly.gateway().profile(memberId, signal),
    saveProfile: (memberId, kvNumber) => {
      const trimmed = kvNumber.trim();
      return assembly
        .gateway()
        .saveProfile(memberId, trimmed === "" ? null : trimmed);
    },
  };
}
