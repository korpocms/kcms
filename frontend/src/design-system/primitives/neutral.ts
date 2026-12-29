import { type BrandName, brandTones } from "./brand.ts";
import { toHex, toOklch } from "./oklch.ts";

/**
 * An almost colourless grey, for backgrounds, surfaces, text, and
 * outlines, as it looks with violet, the default brand. It carries a trace
 * of the primary colour, so large surfaces belong to it instead of
 * standing beside it.
 */
const violetNeutral = {
  50: "#F8F7FC",
  100: "#F0F0F5",
  150: "#E9E9EE",
  200: "#E1E1E7",
  300: "#CCCCD5",
  400: "#A7A7B2",
  450: "#898893",
  500: "#7C7B86",
  600: "#605F69",
  700: "#46454F",
  800: "#2D2D35",
  850: "#24242B",
  900: "#1C1C22",
  925: "#17161B",
  950: "#111014",
} as const;

export type NeutralStep = keyof typeof violetNeutral;

/**
 * The grey of a brand: every step keeps its lightness, and its trace of
 * colour turns by the angle between the hue of the brand and violet.
 */
export function neutralRamp(name: BrandName): Record<NeutralStep, string> {
  const { hue, tint } = brandTones[name];
  const turn = hue - brandTones.violet.hue;
  return mapSteps((color) => {
    const violet = toOklch(color);
    return toHex({
      lightness: violet.lightness,
      chroma: violet.chroma * tint,
      hue: violet.hue + turn,
    });
  });
}

/**
 * The steps of the grey of the brand the document has chosen, violet if it
 * has chosen none, such as "var(--kcms-neutral-50, #F8F7FC)". White is the
 * same with every brand.
 */
export const neutral = {
  0: "#FFFFFF",
  ...mapSteps((color, step) => `var(--kcms-neutral-${step}, ${color})`),
} as const;

function mapSteps(
  map: (color: string, step: string) => string,
): Record<NeutralStep, string> {
  return Object.fromEntries(
    Object.entries(violetNeutral).map(([step, color]) => [
      step,
      map(color, step),
    ]),
  ) as unknown as Record<NeutralStep, string>;
}
