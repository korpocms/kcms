import type {
  BandPartEntry,
  ColoursEntry,
} from "../../domain/public-api/organizations-facade";
import { useOrganizationsFacade } from "./organizations-facade-context";

/** An organization's band as it is drawn, with the colours as text. */
export type OrganizationBand = {
  readonly parts: readonly BandPartEntry[];
  readonly text: string;
};

/**
 * Turns an organization's colours into its band, null without colours.
 * It loads nothing, so it also draws the colours another feature got
 * with its own data.
 */
export function useBandOf(): (
  colours: ColoursEntry | null,
) => OrganizationBand | null {
  const facade = useOrganizationsFacade();
  return (colours) =>
    colours === null
      ? null
      : { parts: facade.band(colours), text: facade.colourText(colours) };
}
