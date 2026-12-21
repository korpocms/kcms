/**
 * Raw durations, named by their length in milliseconds, and easing curves.
 */
export const duration = {
  100: "100ms",
  200: "200ms",
  300: "300ms",
  800: "800ms",
} as const;

export const easing = {
  standard: "cubic-bezier(0.2, 0, 0, 1)",
  decelerate: "cubic-bezier(0, 0, 0, 1)",
  linear: "linear",
} as const;
