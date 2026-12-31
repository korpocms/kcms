import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createOrganizationsAssembly } from "../internal/assembly/organizations-assembly";
import { colourBand } from "../model/colour-band";
import {
  colourText,
  groundPhrase,
  percussionPhrase,
} from "../model/colour-text";
import { foundingDateText } from "../model/founding-date";
import type {
  ApplyImportOutcome,
  BandPart,
  ColourChoice,
  ColourInput,
  ColourRef,
  Colours,
  DeleteColourOutcome,
  DeleteOutcome,
  FoundingDate,
  ImportField,
  ImportFileReason,
  ImportPreview,
  ImportResult,
  Organization,
  OrganizationInput,
  OrganizationLink,
  OrganizationStatus,
  OrganizationSummary,
  PaletteColour,
  PreviewImportOutcome,
  SaveColourOutcome,
  SaveOutcome,
} from "../model/organizations";

/** An organization as the register lists it, with its colours. */
export type OrganizationSummaryEntry = OrganizationSummary;

/** An organization's colours: its stripes, Grund, and Perkussion. */
export type ColoursEntry = Colours;

/** One part of a drawn band: its height in units and its drawing colour. */
export type BandPartEntry = BandPart;

/**
 * An organization for its page, with its history, texts, and contact
 * details, null for a user who may not see them.
 */
export type OrganizationEntry = Organization;

/** Another organization as a page links to it. */
export type OrganizationLinkEntry = OrganizationLink;

/** The day an organization was founded, perhaps without day or month. */
export type FoundingDateEntry = FoundingDate;

/** Whether an organization is aktiv, vertagt, aufgelöst, or fusioniert. */
export type OrganizationStatusEntry = OrganizationStatus;

/** Every field of an organization as it is saved. */
export type OrganizationInputEntry = OrganizationInput;

/** An organization's colours as they are saved, by the palette's IDs. */
export type ColourChoiceEntry = ColourChoice;

/** How saving an organization ended: saved, refused, or failed. */
export type OrganizationSaveOutcome = SaveOutcome;

/** How deleting an organization ended: deleted, refused, or failed. */
export type OrganizationDeleteOutcome = DeleteOutcome;

/** A colour as the organizations' colours use it. */
export type ColourRefEntry = ColourRef;

/** A colour of the palette with its spellings and how many use it. */
export type PaletteColourEntry = PaletteColour;

/** A colour of the palette as it is saved. */
export type ColourInputEntry = ColourInput;

/** How saving a colour ended: saved, refused, or failed. */
export type ColourSaveOutcome = SaveColourOutcome;

/** How deleting a colour ended: deleted, refused, or failed. */
export type ColourDeleteOutcome = DeleteColourOutcome;

/** A field of an organization, as an import names what it changes. */
export type ImportFieldEntry = ImportField;

/** What an import would do: added, changed, taken over, and unchanged. */
export type ImportPreviewEntry = ImportPreview;

/** What an import did. */
export type ImportResultEntry = ImportResult;

/** Why the server refused a file to import. */
export type ImportFileReasonEntry = ImportFileReason;

/** How previewing an import ended: the preview, a refused file, or failed. */
export type ImportPreviewOutcome = PreviewImportOutcome;

/** How an import ended: what it did, a refused file, or failed. */
export type ImportApplyOutcome = ApplyImportOutcome;

/**
 * A colour as text in colours, inflected as it is there: "auf weißem
 * Grund" and "mit weißer Perkussion".
 */
export type ColourPhrases = {
  readonly ground: string;
  readonly percussion: string;
};

/**
 * The Organizations feature for the rest of the frontend (PRD 015): the
 * register of Korporationen with their colours.
 */
export type OrganizationsFacade = {
  /** Every organization of the register, by name. */
  list(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly OrganizationSummaryEntry[]>>;
  /**
   * The organization with the slug for its page, or null if no
   * organization has it.
   */
  organization(
    slug: string,
    signal: AbortSignal,
  ): Promise<RequestResult<OrganizationEntry | null>>;
  /**
   * Creates an organization when the ID is null, otherwise replaces every
   * field of the one with the ID; the slug stays.
   */
  save(
    id: string | null,
    organization: OrganizationInputEntry,
  ): Promise<OrganizationSaveOutcome>;
  /** Deletes the organization unless another record refers to it. */
  delete(id: string): Promise<OrganizationDeleteOutcome>;
  /** Every colour of the palette with its spellings and usage, by name. */
  colours(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly PaletteColourEntry[]>>;
  /**
   * Creates a colour of the palette when the ID is null, otherwise
   * replaces every field and the spellings of the one with the ID.
   */
  saveColour(
    id: string | null,
    colour: ColourInputEntry,
  ): Promise<ColourSaveOutcome>;
  /** Deletes the colour of the palette unless an organization uses it. */
  deleteColour(id: string): Promise<ColourDeleteOutcome>;
  /**
   * What importing the file in the KCMS format for organizations would
   * do, without saving anything.
   */
  previewImport(file: File): Promise<ImportPreviewOutcome>;
  /**
   * Imports the file: adds, changes, and takes over organizations, and
   * adds the colours the palette does not know. Nothing is deleted.
   */
  applyImport(file: File): Promise<ImportApplyOutcome>;
  /** The parts of the band the colours are drawn as, from top to bottom. */
  band(colours: ColoursEntry): readonly BandPartEntry[];
  /** The colours as text, such as "Grün-Schwarz auf weißem Grund". */
  colourText(colours: ColoursEntry): string;
  /**
   * The colour as Grund and as Perkussion in the text of colours, its
   * adjective inflected unless it takes no ending.
   */
  colourPhrases(
    colour: Pick<ColourRefEntry, "adjective" | "invariable">,
  ): ColourPhrases;
  /** The founding date as "06.12.1853", "12.1853", or "1853". */
  foundingDateText(date: FoundingDateEntry): string;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createOrganizationsFacade(rpc: RpcClient): OrganizationsFacade {
  const assembly = createOrganizationsAssembly(rpc);
  return {
    list: (signal) => assembly.gateway().list(signal),
    organization: (slug, signal) =>
      assembly.gateway().organization(slug, signal),
    save: (id, organization) => assembly.gateway().save(id, organization),
    delete: (id) => assembly.gateway().delete(id),
    colours: (signal) => assembly.gateway().colours(signal),
    saveColour: (id, colour) => assembly.gateway().saveColour(id, colour),
    deleteColour: (id) => assembly.gateway().deleteColour(id),
    previewImport: (file) => assembly.gateway().previewImport(file),
    applyImport: (file) => assembly.gateway().applyImport(file),
    band: colourBand,
    colourText,
    colourPhrases: (colour) => ({
      ground: groundPhrase(colour),
      percussion: percussionPhrase(colour),
    }),
    foundingDateText,
  };
}
