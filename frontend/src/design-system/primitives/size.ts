/**
 * Raw sizes of elements, named by their size in pixels at the default root
 * font size.
 */
export const size = {
  16: "1rem",
  20: "1.25rem",
  24: "1.5rem",
  32: "2rem",
  36: "2.25rem",
  40: "2.5rem",
  44: "2.75rem",
  64: "4rem",
  96: "6rem",
  128: "8rem",
  160: "10rem",
  240: "15rem",
  272: "17rem",
  320: "20rem",
  400: "25rem",
  420: "26.25rem",
  768: "48rem",
  1280: "80rem",
  1536: "96rem",
} as const;

/**
 * Raw sizes relative to the browser window.
 */
export const viewport = {
  /** The full height of the visible window, also on mobile browsers. */
  fullHeight: "100dvh",
} as const;
