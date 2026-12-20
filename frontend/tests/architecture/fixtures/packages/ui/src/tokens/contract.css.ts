import { createThemeContract } from "@vanilla-extract/css";

export const vars = createThemeContract({
  color: { primary: null, onPrimary: null },
  font: { weight: { label: null } },
  space: {
    screen: { compact: null, regular: null },
    element: { compact: null, regular: null },
    stack: { regular: null },
  },
});
