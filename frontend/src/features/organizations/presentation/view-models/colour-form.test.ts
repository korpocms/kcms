import { describe, expect, it } from "vitest";
import type { ColourRefEntry } from "../../domain/public-api/organizations-facade";
import {
  changeColourForm,
  colourChoiceOfForm,
  colourFormOf,
  colourPreview,
  colourProblems,
  EMPTY_COLOUR_FORM,
  hasColourProblems,
} from "./colour-form";

const colour = (
  id: string,
  drawing: string | null = "#000000",
): ColourRefEntry => ({
  id,
  name: id,
  adjective: id.toLowerCase(),
  invariable: false,
  drawing,
});

const gruen = colour("Grün");
const schwarz = colour("Schwarz");
const weiss = colour("Weiß");
const gold = colour("Gold");
const blau = colour("Blau");

const draw = {
  band: () => [],
  colourText: (colours: { stripes: readonly ColourRefEntry[] }) =>
    colours.stripes.map((stripe) => stripe.name).join("-"),
};

describe("colourFormOf", () => {
  it("starts without colours, ready for two stripes", () => {
    expect(colourFormOf(null)).toBe(EMPTY_COLOUR_FORM);
  });

  it("tells one Perkussion from a split one", () => {
    const same = colourFormOf({
      stripes: [gruen, schwarz],
      ground: weiss,
      percussionTop: gold,
      percussionBottom: gold,
    });
    expect(same).toEqual({
      hasColours: true,
      stripeIds: ["Grün", "Schwarz"],
      groundId: "Weiß",
      percussion: "same",
      percussionTopId: "Gold",
      percussionBottomId: "Gold",
    });
    expect(
      colourFormOf({
        stripes: [blau, weiss, gold],
        ground: null,
        percussionTop: gold,
        percussionBottom: blau,
      }).percussion,
    ).toBe("split");
  });
});

describe("changeColourForm", () => {
  const form = { ...EMPTY_COLOUR_FORM, hasColours: true };

  it("keeps two to four stripes", () => {
    expect(
      changeColourForm(form, { kind: "remove-stripe" }).stripeIds,
    ).toHaveLength(2);
    const four = changeColourForm(
      changeColourForm(form, { kind: "add-stripe" }),
      { kind: "add-stripe" },
    );
    expect(four.stripeIds).toHaveLength(4);
    expect(
      changeColourForm(four, { kind: "add-stripe" }).stripeIds,
    ).toHaveLength(4);
  });

  it("starts the bottom of a split Perkussion with its top, and ignores unknown kinds", () => {
    const top = changeColourForm(
      changeColourForm(form, { kind: "percussion", mode: "same" }),
      { kind: "percussion-top", id: "Gold" },
    );
    expect(
      changeColourForm(top, { kind: "percussion", mode: "split" }),
    ).toMatchObject({
      percussion: "split",
      percussionBottomId: "Gold",
    });
    expect(
      changeColourForm(top, { kind: "percussion", mode: "both" }).percussion,
    ).toBe("same");
  });
});

describe("colourProblems", () => {
  it("asks for every stripe and the colours the Perkussion needs", () => {
    const form = {
      ...EMPTY_COLOUR_FORM,
      hasColours: true,
      stripeIds: ["Grün", ""],
      percussion: "split" as const,
      percussionTopId: "Gold",
    };
    expect(colourProblems(form)).toEqual({
      stripes: ["none", "missing"],
      percussionTop: "none",
      percussionBottom: "missing",
    });
    expect(hasColourProblems(colourProblems(EMPTY_COLOUR_FORM))).toBe(false);
  });
});

describe("colourChoiceOfForm", () => {
  it("saves no colours, one Perkussion at both ends, or a split one", () => {
    expect(colourChoiceOfForm(EMPTY_COLOUR_FORM)).toBeNull();
    const form = {
      hasColours: true,
      stripeIds: ["Grün", "Schwarz"],
      groundId: "",
      percussion: "same" as const,
      percussionTopId: "Gold",
      percussionBottomId: "Blau",
    };
    expect(colourChoiceOfForm(form)).toEqual({
      stripeIds: ["Grün", "Schwarz"],
      groundId: null,
      percussionTopId: "Gold",
      percussionBottomId: "Gold",
    });
    expect(
      colourChoiceOfForm({ ...form, percussion: "none" })?.percussionBottomId,
    ).toBeNull();
  });
});

describe("colourPreview", () => {
  const palette = [gruen, schwarz, weiss, gold];

  it("draws the band once every colour is chosen", () => {
    const form = {
      ...EMPTY_COLOUR_FORM,
      hasColours: true,
      stripeIds: ["Grün", ""],
    };
    expect(colourPreview(form, palette, draw)).toEqual({ kind: "incomplete" });
    expect(
      colourPreview({ ...form, stripeIds: ["Grün", "Schwarz"] }, palette, draw),
    ).toEqual({ kind: "band", parts: [], text: "Grün-Schwarz" });
    expect(colourPreview(EMPTY_COLOUR_FORM, palette, draw)).toEqual({
      kind: "none",
    });
  });
});
