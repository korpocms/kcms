/**
 * Raw typography values. A font family is a stack: the font the design
 * system ships, followed by system fonts for the time before it loads.
 * Exchanging the font means changing its stack here and its import in
 * root/fonts.ts.
 */
export const fontStacks = {
  inter:
    '"Inter Variable", Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
} as const;

/**
 * Font sizes, named by their size in pixels at the default root font size.
 */
export const fontSizes = {
  12: "0.75rem",
  14: "0.875rem",
  16: "1rem",
  20: "1.25rem",
  24: "1.5rem",
  32: "2rem",
  40: "2.5rem",
} as const;

export const fontWeights = {
  regular: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
} as const;

export const lineHeights = {
  tight: "1.2",
  snug: "1.35",
  normal: "1.5",
} as const;
