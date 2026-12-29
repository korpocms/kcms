/**
 * The primary colour as a ramp per brand. The document chooses the ramp by
 * setting the variables of brand-variables.ts; without them the default applies.
 */

/**
 * The values of one brand, from the palest to the darkest step.
 */
export type Ramp = Readonly<Record<BrandStep, string>>;

export type BrandStep =
  | 50
  | 100
  | 200
  | 300
  | 400
  | 500
  | 600
  | 700
  | 800
  | 900
  | 950;

export type BrandName =
  | "violet"
  | "darkred"
  | "pink"
  | "lightgreen"
  | "green"
  | "blue"
  | "lightblue"
  | "graphite";

export const brandRamps: Readonly<Record<BrandName, Ramp>> = {
  /** A cool, deep violet: the default. */
  violet: {
    50: "#F4F2FC",
    100: "#E9E5F9",
    200: "#D3CBF3",
    300: "#B3A5EA",
    400: "#8C78DD",
    500: "#6A52CC",
    600: "#5438B5",
    700: "#452C96",
    800: "#39257A",
    900: "#2B1D5C",
    950: "#1B1240",
  },
  darkred: {
    50: "#FBF1F1",
    100: "#F7E2E3",
    200: "#EFC6C7",
    300: "#E19BA0",
    400: "#CB6872",
    500: "#AC3549",
    600: "#931533",
    700: "#780D27",
    800: "#620D20",
    900: "#4F111C",
    950: "#360911",
  },
  pink: {
    50: "#FCF0F5",
    100: "#F9E0EC",
    200: "#FFC4E1",
    300: "#FB8DC8",
    400: "#D2589D",
    500: "#D9409C",
    600: "#BF1984",
    700: "#A21770",
    800: "#891D60",
    900: "#510035",
    950: "#380023",
  },
  lightgreen: {
    50: "#F1F5EC",
    100: "#E3ECDA",
    200: "#DCF7BD",
    300: "#AFDC72",
    400: "#729A31",
    500: "#6E9D06",
    600: "#5C8405",
    700: "#4E7100",
    800: "#436202",
    900: "#203200",
    950: "#142100",
  },
  green: {
    50: "#EEF6F1",
    100: "#DEEDE3",
    200: "#ACD3BB",
    300: "#72BA91",
    400: "#479F71",
    500: "#048754",
    600: "#016D42",
    700: "#005A36",
    800: "#014B2C",
    900: "#01351E",
    950: "#002312",
  },
  blue: {
    50: "#EFF4FD",
    100: "#DEE9FB",
    200: "#BED2F7",
    300: "#8EB1F0",
    400: "#5788E4",
    500: "#3770E0",
    600: "#1D57C8",
    700: "#1748A8",
    800: "#163D8B",
    900: "#0A265F",
    950: "#051842",
  },
  lightblue: {
    50: "#EDF5FB",
    100: "#DBEBF6",
    200: "#B6D7ED",
    300: "#7DB9E0",
    400: "#2B94CE",
    500: "#0890CD",
    600: "#0677AB",
    700: "#006593",
    800: "#00577F",
    900: "#012F47",
    950: "#011F30",
  },
  graphite: {
    50: "#F3F3F4",
    100: "#E7E8EA",
    200: "#D0D1D4",
    300: "#AEB1B6",
    400: "#878B92",
    500: "#575B63",
    600: "#41454E",
    700: "#33363D",
    800: "#272A2F",
    900: "#292B30",
    950: "#1A1C1F",
  },
};

/**
 * What a brand passes on to the grey of surfaces, text, and outlines
 * (neutral.ts): its hue in OKLCH degrees, and how strongly the grey is
 * tinted, where 1 is the tint of violet.
 */
export const brandTones: Readonly<
  Record<BrandName, { readonly hue: number; readonly tint: number }>
> = {
  violet: { hue: 288, tint: 1 },
  darkred: { hue: 15, tint: 1 },
  pink: { hue: 348, tint: 1 },
  lightgreen: { hue: 128, tint: 1 },
  green: { hue: 158, tint: 1 },
  blue: { hue: 262, tint: 1 },
  lightblue: { hue: 238, tint: 1 },
  /** Almost without colour itself, so its grey is too. */
  graphite: { hue: 264, tint: 0.3 },
};

/**
 * A step of the brand the document has chosen, violet if it has chosen
 * none: "var(--kcms-brand-700, #452C96)".
 */
export function brand(step: BrandStep): string {
  return `var(--kcms-brand-${step}, ${brandRamps.violet[step]})`;
}

/**
 * The same step of every brand, whichever the document has chosen, to
 * show the brands beside each other.
 */
export function everyBrand(step: BrandStep): Record<BrandName, string> {
  return Object.fromEntries(
    Object.entries(brandRamps).map(([name, ramp]) => [name, ramp[step]]),
  ) as Record<BrandName, string>;
}
