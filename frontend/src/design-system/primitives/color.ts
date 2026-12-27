/**
 * Raw colour values of the design system. Only tokens use them; components
 * use tokens, which give each colour its meaning per theme.
 */

/**
 * A cool, deep purple: the primary colour.
 */
export const purple = {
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
} as const;

/**
 * An almost colourless grey, for backgrounds, surfaces, text, and
 * outlines. It carries a trace of the primary colour's hue, so large
 * surfaces belong to the purple instead of standing beside it.
 */
export const neutral = {
  0: "#FFFFFF",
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

/**
 * Translucent darkenings, for the backdrop behind dialogs and side panels.
 * Hex with alpha in the form #RRGGBBAA.
 */
export const scrim = {
  soft: "#0F111466",
  strong: "#000000A6",
} as const;

export const red = {
  50: "#FDF2F2",
  100: "#FCE4E4",
  200: "#F9C9C9",
  300: "#F4A3A3",
  400: "#EC7070",
  500: "#DE4545",
  600: "#C42B2B",
  700: "#A32222",
  800: "#861F1F",
  900: "#6F1E1E",
  950: "#3C0B0B",
} as const;

export const green = {
  50: "#EFFAF3",
  100: "#D8F3E1",
  200: "#B4E6C6",
  300: "#82D2A3",
  400: "#4CB67C",
  500: "#2A9A60",
  600: "#1C7C4C",
  700: "#18633F",
  800: "#164F34",
  900: "#13412C",
  950: "#082417",
} as const;

export const amber = {
  50: "#FFF8EB",
  100: "#FEEBC7",
  200: "#FDD58A",
  300: "#FCBA4D",
  400: "#FAA024",
  500: "#E07E0B",
  600: "#BA5B06",
  700: "#94420A",
  800: "#79360F",
  900: "#662D10",
  950: "#3B1604",
} as const;

/**
 * Hues that only charts use, beside purple, amber, red, and green, so
 * that eight series can be told apart. Each holds the step for the light
 * theme and the step for the dark theme, from the reference palette of
 * the data visualisation guide (tokens/chart-colors.ts); blue also holds
 * the steps of the sequential ramp.
 */
export const blue = {
  100: "#CCE3FD",
  300: "#84B9F3",
  400: "#338CED",
  500: "#257DE0",
  600: "#2370CD",
  700: "#1757AC",
  900: "#0E3D7E",
} as const;

export const orange = {
  500: "#F47230",
  600: "#E76624",
} as const;

export const teal = {
  500: "#00B894",
  600: "#00A888",
} as const;

export const pink = {
  300: "#EE7FAC",
  500: "#E24D8B",
} as const;

/**
 * A yellowish green, set apart from the bluish green of success, so a
 * series never looks like a status.
 */
export const leaf = {
  500: "#0AAC23",
  600: "#008A17",
} as const;
