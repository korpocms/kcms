/**
 * Raw box shadows: a small, a medium, and a large elevation, each as a
 * short, soft drop. The light set darkens gently; on dark backgrounds a
 * shadow must be denser to be seen at all.
 */
export const shadowLight = {
  small: "0 1px 2px 0 #1C1C220D",
  medium: "0 1px 2px 0 #1C1C220F, 0 8px 24px -6px #1C1C221F",
  large: "0 2px 6px -1px #1C1C2214, 0 24px 48px -12px #1C1C2238",
} as const;

export const shadowDark = {
  small: "0 1px 2px 0 #00000052",
  medium: "0 1px 3px 0 #00000066, 0 4px 12px -2px #00000066",
  large: "0 4px 8px -2px #00000080, 0 18px 40px -8px #0000009E",
} as const;
