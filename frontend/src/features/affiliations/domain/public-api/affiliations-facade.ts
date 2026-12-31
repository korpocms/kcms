import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createAffiliationsAssembly } from "../internal/assembly/affiliations-assembly";
import type {
  Affiliation,
  AffiliationInput,
  AffiliationOrganization,
  AffiliationRemoveOutcome,
  AffiliationSaveOutcome,
  AffiliationStep,
  AffiliationsProfileOutcome,
  OrganizationMember,
} from "../model/affiliations";
import { semesterChoices, semesterLabel } from "../model/semester";

/**
 * A member's membership in another association, its steps by semester.
 * endedIn is the semester it ended in, or null while it lasts.
 */
export type AffiliationEntry = Affiliation;

/**
 * What happened in a membership in one semester of the calendar, given as
 * its year and S for summer or W for winter, such as 2014W. note is null
 * without one.
 */
export type AffiliationStepEntry = AffiliationStep;

/** A membership to save, its steps in any order. */
export type AffiliationToSave = AffiliationInput;

/**
 * An organization of the register by its name with type and city, and
 * its colours, null without any.
 */
export type AffiliationOrganizationEntry = AffiliationOrganization;

/**
 * A member who belongs to an organization, their steps by semester;
 * endedIn is the semester the membership ended in, null while it lasts.
 */
export type OrganizationMemberEntry = OrganizationMember;

/** The section of a member's profile, or that the caller may not see it. */
export type AffiliationsProfileResult = AffiliationsProfileOutcome;

/** How saving an affiliation ended: saved, refused, or failed. */
export type AffiliationSaveResult = AffiliationSaveOutcome;

/** How deleting an affiliation ended: deleted, refused, or failed. */
export type AffiliationRemoveResult = AffiliationRemoveOutcome;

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
  /**
   * Records that the member belongs to an organization, or changes the
   * member's affiliation with the ID.
   */
  save(
    memberId: string,
    id: string | null,
    input: AffiliationToSave,
  ): Promise<AffiliationSaveResult>;
  /** Deletes the member's affiliation with its steps. */
  remove(memberId: string, id: string): Promise<AffiliationRemoveResult>;
  /** The organizations a member can belong to, by name. */
  choices(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly AffiliationOrganizationEntry[]>>;
  /**
   * The members who belong to the organization, then those who belonged
   * to it, each by name. Needs affiliations.all.view.
   */
  membersOf(
    organizationId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly OrganizationMemberEntry[]>>;
  /** A semester as people write it, such as WS 2014/15 for 2014W. */
  semesterLabel(semester: string): string;
  /**
   * The semesters a step can have, newest first, up to those that begin
   * next year. today is YYYY-MM-DD.
   */
  semesterChoices(today: string): readonly string[];
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createAffiliationsFacade(rpc: RpcClient): AffiliationsFacade {
  const assembly = createAffiliationsAssembly(rpc);
  return {
    profile: (memberId, signal) => assembly.gateway().profile(memberId, signal),
    save: (memberId, id, input) => assembly.gateway().save(memberId, id, input),
    remove: (memberId, id) => assembly.gateway().remove(memberId, id),
    choices: (signal) => assembly.gateway().choices(signal),
    membersOf: (organizationId, signal) =>
      assembly.gateway().membersOf(organizationId, signal),
    semesterLabel,
    semesterChoices,
  };
}
