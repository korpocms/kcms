/**
 * Raw box shadows: a small, a medium, and a large elevation, each as a
 * short, soft drop. The light set darkens gently; on dark backgrounds a
 * shadow must be denser to be seen at all.
 */
export const shadowLight = {
  small: "0 1px 2px 0 #1A1D220F",
  medium: "0 1px 3px 0 #1A1D2214, 0 4px 10px -2px #1A1D2214",
  large: "0 4px 8px -2px #1A1D221A, 0 18px 36px -8px #1A1D2229",
} as const;

export const shadowDark = {
  small: "0 1px 2px 0 #00000052",
  medium: "0 1px 3px 0 #00000066, 0 4px 12px -2px #00000066",
  large: "0 4px 8px -2px #00000080, 0 18px 40px -8px #0000009E",
} as const;
