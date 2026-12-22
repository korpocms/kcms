import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import { createBierfamilieAssembly } from "../internal/assembly/bierfamilie-assembly";

/**
 * A Leibbursch or a Leibfux: the member, the display name, and the day of
 * the form YYYY-MM-DD the link began.
 */
export type RelativeView = {
  readonly memberId: string;
  readonly name: string;
  readonly since: string;
};

/**
 * The Bierfamilie section of a member's profile: the Leibbursch, null
 * without one, the Leibfüchse, oldest link first, and whether the caller
 * may change the Leibbursch.
 */
export type BierfamilieProfileView = {
  readonly leibbursch: RelativeView | null;
  readonly leibfuechse: readonly RelativeView[];
  readonly canEditLeibbursch: boolean;
};

/**
 * The section, or that the caller may not see it.
 */
export type BierfamilieProfileResult =
  | { readonly kind: "visible"; readonly profile: BierfamilieProfileView }
  | { readonly kind: "hidden" };

/**
 * How saving a Leibbursch ended: saved, or refused because the Leibbursch
 * is not a member, is the member, or the day is missing.
 */
export type LeibburschSaveResult =
  | { readonly kind: "saved"; readonly profile: BierfamilieProfileView }
  | { readonly kind: "unknown-member" }
  | { readonly kind: "self-as-leibbursch" }
  | { readonly kind: "leibfux-as-leibbursch" }
  | { readonly kind: "missing-since" };

/**
 * A member that can be chosen as Leibbursch.
 */
export type LeibburschChoiceView = {
  readonly memberId: string;
  readonly name: string;
};

/**
 * The Bierfamilie feature for the rest of the frontend: the section and
 * the Werdegang entries of the profile page (ADR 036). A plain object;
 * app/composition creates it and passes it on through
 * BierfamilieFacadeProvider.
 */
export type BierfamilieFacade = {
  profile(memberId: string): Promise<BierfamilieProfileResult>;
  /** Links the member to the Leibbursch since the day; null removes the link. */
  setLeibbursch(
    memberId: string,
    leibburschId: string | null,
    since: string | null,
  ): Promise<LeibburschSaveResult>;
  choices(): Promise<readonly LeibburschChoiceView[]>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createBierfamilieFacade(rpc: RpcClient): BierfamilieFacade {
  const assembly = createBierfamilieAssembly(rpc);
  return {
    profile: (memberId) => assembly.gateway().profile(memberId),
    setLeibbursch: (memberId, leibburschId, since) =>
      assembly.gateway().setLeibbursch(memberId, leibburschId, since),
    choices: () => assembly.gateway().choices(),
  };
}
