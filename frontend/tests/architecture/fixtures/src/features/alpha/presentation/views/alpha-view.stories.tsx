export default {
  title: "Alpha",
  // Allowed: a11y settings that keep the error mode.
  parameters: { a11y: { test: "error", config: { rules: [] } } },
};

// Forbidden: a story that only reports violations.
export const Reported = {
  parameters: { a11y: { test: "off" } },
};

// Forbidden: a story that disables the checks.
export const Disabled = {
  parameters: { a11y: { disable: true } },
};

// Allowed: a story without a11y settings.
export const Plain = {};
