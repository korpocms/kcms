// Forbidden: a story that makes the checks manual.
export const Manual = {
  globals: { a11y: { manual: true } },
};

// Allowed: a story that repeats the error mode.
export const Checked = {
  parameters: { a11y: { test: "error" } },
};
