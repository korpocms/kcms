import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createAffiliationsAssembly } from "../internal/assembly/affiliations-assembly";
import type {
  Affiliation,
  AffiliationOrganization,
  AffiliationSaveOutcome,
  AffiliationsProfileOutcome,
} from "../model/affiliations";

/** A member's membership in another association. */
export type AffiliationEntry = Affiliation;

/**
 * An organization of the register by its name with type and city, and
 * its colours, null without any.
 */
export type AffiliationOrganizationEntry = AffiliationOrganization;

/** The section of a member's profile, or that the caller may not see it. */
export type AffiliationsProfileResult = AffiliationsProfileOutcome;

/** How saving an affiliation ended: saved, refused, or failed. */
export type AffiliationSaveResult = AffiliationSaveOutcome;

/**
 * The Affiliations feature for the rest of the frontend: the memberships
 * of members in other associations (PRD 017). A plain object;
 * app/composition creates it and passes it on through
 * AffiliationsFacadeProvider. signal cancels what is read.
 */
export type AffiliationsFacade = {
  profile(
    memberId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<AffiliationsProfileResult>>;
  /** Records that the member belongs to the organization. */
  save(
    memberId: string,
    organizationId: string,
  ): Promise<AffiliationSaveResult>;
  /** The organizations a member can belong to, by name. */
  choices(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly AffiliationOrganizationEntry[]>>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createAffiliationsFacade(rpc: RpcClient): AffiliationsFacade {
  const assembly = createAffiliationsAssembly(rpc);
  return {
    profile: (memberId, signal) => assembly.gateway().profile(memberId, signal),
    save: (memberId, organizationId) =>
      assembly.gateway().save(memberId, organizationId),
    choices: (signal) => assembly.gateway().choices(signal),
  };
}
