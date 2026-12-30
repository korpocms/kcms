import { describe, expect, it } from "vitest";
import { colourText, groundPhrase, percussionPhrase } from "./colour-text";
import type { ColourRef, Colours } from "./organizations";

const colour = (
  name: string,
  adjective: string,
  invariable = false,
): ColourRef => ({ id: name, name, adjective, invariable, drawing: null });

const gruen = colour("Grün", "grün");
const schwarz = colour("Schwarz", "schwarz");
const weiss = colour("Weiß", "weiß");
const silber = colour("Silber", "silbern");
const gold = colour("Gold", "golden");
const rot = colour("Rot", "rot");
const blau = colour("Blau", "blau");
const rosa = colour("Rosa", "rosa", true);
const lila = colour("Lila", "lila", true);

const colours = (parts: Partial<Colours>): Colours => ({
  stripes: [],
  ground: null,
  percussionTop: null,
  percussionBottom: null,
  ...parts,
});

describe("colourText", () => {
  it("joins two stripes with a hyphen and inflects Grund and Perkussion", () => {
    expect(
      colourText(
        colours({
          stripes: [gruen, schwarz],
          ground: weiss,
          percussionTop: silber,
          percussionBottom: silber,
        }),
      ),
    ).toBe("Grün-Schwarz auf weißem Grund mit silberner Perkussion");
  });

  it("separates three stripes with commas", () => {
    expect(
      colourText(
        colours({
          stripes: [gruen, weiss, gold],
          percussionTop: gold,
          percussionBottom: gold,
        }),
      ),
    ).toBe("Grün, Weiß, Gold mit goldener Perkussion");
  });

  it("names a Grund of a stripe's colour", () => {
    expect(
      colourText(
        colours({
          stripes: [schwarz, rot, gold],
          ground: rot,
          percussionTop: gold,
          percussionBottom: gold,
        }),
      ),
    ).toBe("Schwarz, Rot, Gold auf rotem Grund mit goldener Perkussion");
  });

  it("names both ends of a split Perkussion", () => {
    expect(
      colourText(
        colours({
          stripes: [blau, weiss, gold],
          percussionTop: gold,
          percussionBottom: blau,
        }),
      ),
    ).toBe("Blau, Weiß, Gold mit goldener Perkussion oben und blauer unten");
  });

  it("gives invariable adjectives no ending", () => {
    expect(
      colourText(
        colours({
          stripes: [schwarz, weiss, gruen, gold],
          ground: rosa,
          percussionTop: lila,
          percussionBottom: lila,
        }),
      ),
    ).toBe("Schwarz, Weiß, Grün, Gold auf rosa Grund mit lila Perkussion");
  });

  it("writes stripes alone without Grund or Perkussion", () => {
    expect(colourText(colours({ stripes: [blau, weiss] }))).toBe("Blau-Weiß");
  });
});

describe("groundPhrase and percussionPhrase", () => {
  it("inflect the adjective, unless it takes no ending", () => {
    expect(groundPhrase(weiss)).toBe("auf weißem Grund");
    expect(percussionPhrase(silber)).toBe("mit silberner Perkussion");
    expect(groundPhrase(rosa)).toBe("auf rosa Grund");
    expect(percussionPhrase(lila)).toBe("mit lila Perkussion");
  });
});
