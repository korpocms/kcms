const sharedScreenshot = { widths: "natural" };
const widths = [390, 1280];

export default {
  title: "App shell",
  // Allowed: a component that is no page may use the natural size.
  parameters: { screenshot: { widths: "natural" } },
};

// Allowed: one of the two widths.
export const Phone = {
  parameters: { screenshot: { widths: [390] } },
};

// Forbidden: turns the screenshots off.
export const Off = {
  parameters: { screenshot: false },
};

// Forbidden: no widths at all.
export const Empty = {
  parameters: { screenshot: { widths: [] } },
};

// Forbidden: an option that is not widths.
export const Disabled = {
  parameters: { screenshot: { disable: true } },
};

// Forbidden: a spread hides the widths.
export const Spread = {
  parameters: { screenshot: { ...sharedScreenshot } },
};

// Forbidden: widths read from a variable.
export const Computed = {
  parameters: { screenshot: { widths } },
};

// Forbidden: a width other than 390 and 1280.
export const Tablet = {
  parameters: { screenshot: { widths: [768] } },
};
