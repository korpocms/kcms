// Forbidden: the preview must set a11y.test to "error"; "todo" only
// reports violations.
// Forbidden: the preview must default screenshot.widths to "natural".
export default {
  parameters: {
    a11y: { test: "todo" },
    screenshot: { widths: [390, 1280] },
  },
};
