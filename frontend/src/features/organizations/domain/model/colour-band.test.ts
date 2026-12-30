import { describe, expect, it } from "vitest";
import { colourBand } from "./colour-band";
import type { ColourRef, Colours } from "./organizations";

const colour = (name: string, drawing: string | null): ColourRef => ({
  id: name,
  name,
  adjective: name.toLowerCase(),
  invariable: false,
  drawing,
});

const gruen = colour("Grün", "green");
const schwarz = colour("Schwarz", "black");
const weiss = colour("Weiß", "white");
const silber = colour("Silber", "silver");
const gold = colour("Gold", "gold");
const blau = colour("Blau", "blue");
const rot = colour("Rot", "red");

const colours = (parts: Partial<Colours>): Colours => ({
  stripes: [],
  ground: null,
  percussionTop: null,
  percussionBottom: null,
  ...parts,
});

describe("colourBand", () => {
  it("shares 27 units evenly between two stripes", () => {
    expect(colourBand(colours({ stripes: [gruen, schwarz] }))).toEqual([
      { units: 13.5, colour: "green" },
      { units: 13.5, colour: "black" },
    ]);
  });

  it("shares 27 units evenly between three stripes", () => {
    expect(colourBand(colours({ stripes: [gruen, weiss, gold] }))).toEqual([
      { units: 9, colour: "green" },
      { units: 9, colour: "white" },
      { units: 9, colour: "gold" },
    ]);
  });

  it("shares 27 units evenly between four stripes", () => {
    expect(
      colourBand(colours({ stripes: [blau, weiss, rot, schwarz] })),
    ).toEqual([
      { units: 6.75, colour: "blue" },
      { units: 6.75, colour: "white" },
      { units: 6.75, colour: "red" },
      { units: 6.75, colour: "black" },
    ]);
  });

  it("draws a Grund of 4 units with two stripes and a Perkussion outside it", () => {
    expect(
      colourBand(
        colours({
          stripes: [gruen, schwarz],
          ground: weiss,
          percussionTop: silber,
          percussionBottom: silber,
        }),
      ),
    ).toEqual([
      { units: 1, colour: "silver" },
      { units: 4, colour: "white" },
      { units: 9.5, colour: "green" },
      { units: 9.5, colour: "black" },
      { units: 4, colour: "white" },
      { units: 1, colour: "silver" },
    ]);
  });

  it("draws a Grund of 2 units with three stripes", () => {
    expect(
      colourBand(colours({ stripes: [schwarz, rot, gold], ground: rot })),
    ).toEqual([
      { units: 2, colour: "red" },
      { units: 23 / 3, colour: "black" },
      { units: 23 / 3, colour: "red" },
      { units: 23 / 3, colour: "gold" },
      { units: 2, colour: "red" },
    ]);
  });

  it("draws a Grund of 2 units with four stripes", () => {
    expect(
      colourBand(
        colours({ stripes: [blau, weiss, rot, schwarz], ground: gold }),
      ),
    ).toEqual([
      { units: 2, colour: "gold" },
      { units: 5.75, colour: "blue" },
      { units: 5.75, colour: "white" },
      { units: 5.75, colour: "red" },
      { units: 5.75, colour: "black" },
      { units: 2, colour: "gold" },
    ]);
  });

  it("draws each end of a split Perkussion in its own colour", () => {
    expect(
      colourBand(
        colours({
          stripes: [blau, weiss, gold],
          percussionTop: gold,
          percussionBottom: blau,
        }),
      ),
    ).toEqual([
      { units: 1, colour: "gold" },
      { units: 9, colour: "blue" },
      { units: 9, colour: "white" },
      { units: 9, colour: "gold" },
      { units: 1, colour: "blue" },
    ]);
  });

  it("keeps a missing drawing colour missing", () => {
    expect(
      colourBand(colours({ stripes: [gruen, colour("Weinrot", null)] })),
    ).toEqual([
      { units: 13.5, colour: "green" },
      { units: 13.5, colour: null },
    ]);
  });
});
