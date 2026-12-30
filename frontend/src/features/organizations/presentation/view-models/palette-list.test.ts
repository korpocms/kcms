import { describe, expect, it } from "vitest";
import type { PaletteColourEntry } from "../../domain/public-api/organizations-facade";
import {
  colourEditFormOf,
  colourEditProblems,
  colourInputOf,
  contrastOf,
  EMPTY_COLOUR_EDIT_FORM,
  pickerValueOf,
} from "./palette-list";

const colour = (
  id: string,
  drawing: string | null,
  aliases: readonly string[] = [],
): PaletteColourEntry => ({
  id,
  name: id,
  aliases,
  adjective: id.toLowerCase(),
  invariable: false,
  drawing,
  usage: 0,
});

const weiss = colour("Weiß", "#FFFFFF", ["weiss"]);
const schwarz = colour("Schwarz", "#1C1B1F");
const gelb = colour("Gelb", "#F2D21B");
const mint = colour("Mint", null);

describe("colourEditFormOf", () => {
  it("joins the spellings with commas and leaves a missing drawing colour empty", () => {
    expect(
      colourEditFormOf({ ...mint, aliases: ["minze", "mintgruen"] }),
    ).toEqual({
      name: "Mint",
      aliases: "minze, mintgruen",
      adjective: "mint",
      invariable: false,
      drawing: "",
    });
  });
});

describe("colourEditProblems", () => {
  it("asks for a name and an adjective", () => {
    expect(colourEditProblems(EMPTY_COLOUR_EDIT_FORM)).toEqual({
      name: "missing",
      aliases: "none",
      adjective: "missing",
      drawing: "none",
    });
  });

  it("takes an empty drawing colour or #RRGGBB, nothing else", () => {
    const form = { ...colourEditFormOf(weiss) };
    expect(colourEditProblems({ ...form, drawing: " #1e7b34 " }).drawing).toBe(
      "none",
    );
    expect(colourEditProblems({ ...form, drawing: "#1E7B3" }).drawing).toBe(
      "invalid",
    );
    expect(colourEditProblems({ ...form, drawing: "grün" }).drawing).toBe(
      "invalid",
    );
  });
});

describe("colourInputOf", () => {
  it("splits the spellings at commas and drops empty ones", () => {
    expect(
      colourInputOf({
        ...colourEditFormOf(mint),
        aliases: " minze, ,mintgruen,",
        drawing: "  ",
      }),
    ).toEqual({
      name: "Mint",
      aliases: ["minze", "mintgruen"],
      adjective: "mint",
      invariable: false,
      drawing: null,
    });
  });
});

describe("pickerValueOf", () => {
  it("gives the picker small letters and grey while the colour is missing", () => {
    expect(pickerValueOf("#1E7B34")).toBe("#1e7b34");
    expect(pickerValueOf("")).toBe("#808080");
    expect(pickerValueOf("#1E7")).toBe("#808080");
  });
});

describe("contrastOf", () => {
  const palette = [weiss, schwarz, gelb, mint];

  it("picks the colour whose lightness lies furthest away", () => {
    expect(contrastOf(weiss, palette)).toBe(schwarz);
    expect(contrastOf(schwarz, palette)).toBe(weiss);
    expect(contrastOf(gelb, palette)).toBe(schwarz);
  });

  it("picks any drawn colour for a colour without one, and none when no other is drawn", () => {
    expect(contrastOf(mint, palette)).toBe(weiss);
    expect(contrastOf(weiss, [weiss, mint])).toBeUndefined();
  });
});
