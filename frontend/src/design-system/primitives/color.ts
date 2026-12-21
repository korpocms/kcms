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
 * A cool grey with a slight purple tint, for backgrounds, surfaces, text,
 * and outlines.
 */
export const neutral = {
  0: "#FFFFFF",
  50: "#F8F7FB",
  100: "#EFEDF4",
  200: "#DEDBE7",
  300: "#C4C0D1",
  400: "#9F9AB0",
  500: "#7A758C",
  600: "#5D586E",
  700: "#464254",
  800: "#2E2B3A",
  850: "#24212F",
  900: "#1C1A26",
  950: "#131119",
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
