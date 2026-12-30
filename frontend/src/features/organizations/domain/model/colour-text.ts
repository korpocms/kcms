import type { ColourRef, Colours } from "./organizations";

/** The parts of a colour its adjective is formed from. */
type Adjective = Pick<ColourRef, "adjective" | "invariable">;

/**
 * An organization's colours as text (PRD 015): two stripes joined with a
 * hyphen, three or four separated by commas, then the Grund and the
 * Perkussion as inflected adjectives, such as "Grün-Schwarz auf weißem
 * Grund mit silberner Perkussion". A Perkussion whose bottom differs from
 * its top names both: "mit goldener Perkussion oben und blauer unten".
 */
export function colourText(colours: Colours): string {
  const names = colours.stripes.map((stripe) => stripe.name);
  let text = names.join(names.length === 2 ? "-" : ", ");
  if (colours.ground !== null) {
    text += ` ${groundPhrase(colours.ground)}`;
  }
  const top = colours.percussionTop;
  const bottom = colours.percussionBottom;
  if (top !== null && bottom !== null) {
    text +=
      top.id === bottom.id
        ? ` ${percussionPhrase(top)}`
        : ` ${percussionPhrase(top)} oben und ${inflected(bottom, "er")} unten`;
  }
  return text;
}

/** The colour as the Grund of colours: "auf weißem Grund", "auf rosa Grund". */
export function groundPhrase(colour: Adjective): string {
  return `auf ${inflected(colour, "em")} Grund`;
}

/**
 * The colour as the Perkussion of colours: "mit silberner Perkussion",
 * "mit lila Perkussion".
 */
export function percussionPhrase(colour: Adjective): string {
  return `mit ${inflected(colour, "er")} Perkussion`;
}

// The adjective with the ending of the dative: "em" before the masculine
// Grund, "er" before the feminine Perkussion. Colours such as rosa take
// no ending.
function inflected(colour: Adjective, ending: "em" | "er"): string {
  return colour.invariable ? colour.adjective : colour.adjective + ending;
}
