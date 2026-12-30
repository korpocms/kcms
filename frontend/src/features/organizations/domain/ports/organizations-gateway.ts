import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  ApplyImportOutcome,
  ColourInput,
  DeleteColourOutcome,
  DeleteOutcome,
  Organization,
  OrganizationInput,
  OrganizationSummary,
  PaletteColour,
  PreviewImportOutcome,
  SaveColourOutcome,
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
  /** Every colour of the palette with its spellings and usage, by name. */
  colours(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly PaletteColour[]>>;
  /**
   * Creates a colour when the ID is null, otherwise replaces every field
   * and the spellings of the one with the ID.
   */
  saveColour(
    id: string | null,
    colour: ColourInput,
  ): Promise<SaveColourOutcome>;
  /** Deletes the colour unless an organization uses it. */
  deleteColour(id: string): Promise<DeleteColourOutcome>;
  /** What importing the file would do, without saving anything. */
  previewImport(file: File): Promise<PreviewImportOutcome>;
  /** Imports the file. */
  applyImport(file: File): Promise<ApplyImportOutcome>;
};
