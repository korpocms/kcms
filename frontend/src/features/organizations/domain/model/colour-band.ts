import type { BandPart, ColourRef, Colours } from "./organizations";

// The height of the band without its Perkussion (PRD 015).
const BAND_UNITS = 27;

// The Perkussion is a line of 1 unit at the very top and bottom.
const PERCUSSION_UNITS = 1;

/**
 * The parts of an organization's band from top to bottom, after the
 * colour template of the German Wikipedia (PRD 015). The band is 27 units
 * high without its Perkussion. Without a Grund the stripes share it
 * evenly. With a Grund, a strip of it shows at the top and the bottom, 4
 * units each with two stripes and 2 with three or four, and the stripes
 * share the rest. The Perkussion adds 1 unit at each end, outside the
 * Grund.
 */
export function colourBand(colours: Colours): readonly BandPart[] {
  const groundUnits = colours.ground === null ? 0 : groundStrip(colours);
  const stripeUnits = (BAND_UNITS - 2 * groundUnits) / colours.stripes.length;
  const parts: BandPart[] = [];
  if (colours.percussionTop !== null) {
    parts.push(part(colours.percussionTop, PERCUSSION_UNITS));
  }
  if (colours.ground !== null) {
    parts.push(part(colours.ground, groundUnits));
  }
  for (const stripe of colours.stripes) {
    parts.push(part(stripe, stripeUnits));
  }
  if (colours.ground !== null) {
    parts.push(part(colours.ground, groundUnits));
  }
  if (colours.percussionBottom !== null) {
    parts.push(part(colours.percussionBottom, PERCUSSION_UNITS));
  }
  return parts;
}

function groundStrip(colours: Colours): number {
  return colours.stripes.length === 2 ? 4 : 2;
}

function part(colour: ColourRef, units: number): BandPart {
  return { units, colour: colour.drawing };
}
