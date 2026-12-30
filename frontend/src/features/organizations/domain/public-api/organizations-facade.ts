import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createOrganizationsAssembly } from "../internal/assembly/organizations-assembly";
import { colourBand } from "../model/colour-band";
import { colourText } from "../model/colour-text";
import type {
  BandPart,
  Colours,
  OrganizationSummary,
} from "../model/organizations";

/** An organization as the register lists it, with its colours. */
export type OrganizationSummaryEntry = OrganizationSummary;

/** An organization's colours: its stripes, Grund, and Perkussion. */
export type ColoursEntry = Colours;

/** One part of a drawn band: its height in units and its drawing colour. */
export type BandPartEntry = BandPart;

/**
 * The Organizations feature for the rest of the frontend (PRD 015): the
 * register of Korporationen with their colours.
 */
export type OrganizationsFacade = {
  /** Every organization of the register, by name. */
  list(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly OrganizationSummaryEntry[]>>;
  /** The parts of the band the colours are drawn as, from top to bottom. */
  band(colours: ColoursEntry): readonly BandPartEntry[];
  /** The colours as text, such as "Grün-Schwarz auf weißem Grund". */
  colourText(colours: ColoursEntry): string;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createOrganizationsFacade(rpc: RpcClient): OrganizationsFacade {
  const assembly = createOrganizationsAssembly(rpc);
  return {
    list: (signal) => assembly.gateway().list(signal),
    band: colourBand,
    colourText,
  };
}
