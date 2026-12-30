import type {
  ColourInputEntry,
  ColourRefEntry,
  PaletteColourEntry,
} from "../../domain/public-api/organizations-facade";
import type { ColourEditForm, ColourEditProblems } from "../views/palette-view";

/** A drawing colour as the server takes it: a hash sign and six hex digits. */
const DRAWING = /^#[0-9a-f]{6}$/i;

/** The colour the picker shows while the drawing colour is missing. */
const PICKER_FALLBACK = "#808080";

/** The form of a new colour: empty, its adjective inflected. */
export const EMPTY_COLOUR_EDIT_FORM: ColourEditForm = {
  name: "",
  aliases: "",
  adjective: "",
  invariable: false,
  drawing: "",
};

export const NO_COLOUR_EDIT_PROBLEMS: ColourEditProblems = {
  name: "none",
  aliases: "none",
  adjective: "none",
  drawing: "none",
};

/** The form filled with the colour's fields, its spellings comma-separated. */
export function colourEditFormOf(colour: PaletteColourEntry): ColourEditForm {
  return {
    name: colour.name,
    aliases: colour.aliases.join(", "),
    adjective: colour.adjective,
    invariable: colour.invariable,
    drawing: colour.drawing ?? "",
  };
}

/**
 * What is wrong with the form before it is sent: a blank name or
 * adjective, and a drawing colour that is neither empty nor "#RRGGBB".
 * Whether a spelling belongs to another colour the server decides.
 */
export function colourEditProblems(form: ColourEditForm): ColourEditProblems {
  const drawing = form.drawing.trim();
  return {
    name: form.name.trim() === "" ? "missing" : "none",
    aliases: "none",
    adjective: form.adjective.trim() === "" ? "missing" : "none",
    drawing: drawing === "" || DRAWING.test(drawing) ? "none" : "invalid",
  };
}

/** Whether the form has any problem. */
export function hasColourEditProblems(problems: ColourEditProblems): boolean {
  return Object.values(problems).some((problem) => problem !== "none");
}

/**
 * The colour to save from a form without problems: the spellings split
 * at commas, an empty drawing colour as none.
 */
export function colourInputOf(form: ColourEditForm): ColourInputEntry {
  const drawing = form.drawing.trim();
  return {
    name: form.name,
    aliases: form.aliases
      .split(",")
      .map((alias) => alias.trim())
      .filter((alias) => alias !== ""),
    adjective: form.adjective,
    invariable: form.invariable,
    drawing: drawing === "" ? null : drawing,
  };
}

/**
 * The colour the picker shows: the drawing colour in the picker's small
 * letters, or grey while it is missing or not valid yet.
 */
export function pickerValueOf(drawing: string): string {
  const trimmed = drawing.trim();
  return DRAWING.test(trimmed) ? trimmed.toLowerCase() : PICKER_FALLBACK;
}

/**
 * The colour of the palette that stands out most against the colour, by
 * the lightness of their drawing colours, to draw a sample band with it;
 * undefined while the colour or every other one lacks a drawing colour.
 */
export function contrastOf(
  colour: ColourRefEntry,
  palette: readonly ColourRefEntry[],
): ColourRefEntry | undefined {
  if (colour.drawing === null) {
    return palette.find(
      (other) => other.id !== colour.id && other.drawing !== null,
    );
  }
  const own = lightness(colour.drawing);
  let best: ColourRefEntry | undefined;
  let distance = -1;
  for (const other of palette) {
    if (other.id === colour.id || other.drawing === null) {
      continue;
    }
    const apart = Math.abs(lightness(other.drawing) - own);
    if (apart > distance) {
      best = other;
      distance = apart;
    }
  }
  return best;
}

// The relative luminance of a colour "#RRGGBB", after WCAG.
function lightness(drawing: string): number {
  const channel = (start: number) => {
    const value = Number.parseInt(drawing.slice(start, start + 2), 16) / 255;
    return value <= 0.039_28 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}
