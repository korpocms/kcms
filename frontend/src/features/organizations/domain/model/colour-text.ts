import type { ColourRef, Colours } from "./organizations";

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
    text += ` auf ${inflected(colours.ground, "em")} Grund`;
  }
  const top = colours.percussionTop;
  const bottom = colours.percussionBottom;
  if (top !== null && bottom !== null) {
    text +=
      top.id === bottom.id
        ? ` mit ${inflected(top, "er")} Perkussion`
        : ` mit ${inflected(top, "er")} Perkussion oben und ${inflected(bottom, "er")} unten`;
  }
  return text;
}

// The adjective with the ending of the dative: "em" before the masculine
// Grund, "er" before the feminine Perkussion. Colours such as rosa take
// no ending.
function inflected(colour: ColourRef, ending: "em" | "er"): string {
  return colour.invariable ? colour.adjective : colour.adjective + ending;
}
