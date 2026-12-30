import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  DeleteOutcome,
  Organization,
  OrganizationInput,
  OrganizationSummary,
  SaveOutcome,
} from "../model/organizations";

/**
 * The Organizations operations of the API, which the data access layer
 * implements.
 */
export type OrganizationsGateway = {
  /** Every organization of the register with its colours, by name. */
  list(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly OrganizationSummary[]>>;
  /**
   * The organization with the slug for its page, with its contact details
   * only for a user who may see them, or null if no organization has it.
   */
  organization(
    slug: string,
    signal: AbortSignal,
  ): Promise<RequestResult<Organization | null>>;
  /**
   * Creates an organization when the ID is null, otherwise replaces
   * every field of the one with the ID.
   */
  save(
    id: string | null,
    organization: OrganizationInput,
  ): Promise<SaveOutcome>;
  /** Deletes the organization unless another refers to it. */
  delete(id: string): Promise<DeleteOutcome>;
};
