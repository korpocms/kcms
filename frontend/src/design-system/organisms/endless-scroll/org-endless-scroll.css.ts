import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The component keeps the view in place itself; the browser's own
// scroll anchoring would move it a second time.
export const scroller = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
  overflowAnchor: "none",
});

export const sentinel = style({ blockSize: 1 });
