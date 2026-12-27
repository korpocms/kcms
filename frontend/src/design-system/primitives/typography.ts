/**
 * Raw typography values. A font family is a stack: the font the design
 * system ships, followed by system fonts for the time before it loads.
 * Exchanging the font means changing its stack here and its import in
 * root/fonts.ts.
 */
export const fontStacks = {
  inter:
    '"Inter Variable", Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  /**
   * The monospace fonts of the operating system, for code and identifiers.
   * The design system ships no monospace font of its own.
   */
  mono: 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
} as const;

/**
 * Font sizes, named by their size in pixels at the default root font size.
 */
export const fontSizes = {
  12: "0.75rem",
  13: "0.8125rem",
  14: "0.875rem",
  15: "0.9375rem",
  16: "1rem",
  20: "1.25rem",
  24: "1.5rem",
  26: "1.625rem",
  30: "1.875rem",
} as const;

export const fontWeights = {
  regular: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
} as const;

/**
 * Letter spacings: normal for running text, tighter for large type, which
 * reads loose at the spacing made for body text.
 */
export const letterSpacings = {
  normal: "0",
  snug: "-0.01em",
  tight: "-0.02em",
} as const;

export const lineHeights = {
  tight: "1.2",
  snug: "1.35",
  /** 20 pixels on 14-pixel text: dense, but still easy to read. */
  regular: "1.43",
  /** 22 pixels on 15-pixel text: running text that older eyes read too. */
  relaxed: "1.47",
} as const;
