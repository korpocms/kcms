import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { stickyTop } from "../../tokens/sticky-top.css.ts";

// The component keeps the view in place itself; the browser's own
// scroll anchoring would move it a second time.
export const scroller = style({
  display: "flex",
  flexDirection: "column",
  gap: vars.space.stack.loose,
  overflowAnchor: "none",
});

// Wider apart, with a rule between sections, where each section is a
// period of its own, such as a semester.
export const divided = style({ gap: vars.space.element.spacious });

export const sentinel = style({ blockSize: 1 });

// A section scrolled to stops below a sticky toolbar of up to about two
// rows of controls, below what the frame of the page keeps at the top.
export const section = style({
  scrollMarginBlockStart: `calc(${stickyTop} + ${vars.size.interaction.regular} + ${vars.size.interaction.regular} + ${vars.space.stack.loose})`,
  selectors: {
    [`${divided} > & + &`]: {
      paddingBlockStart: vars.space.element.spacious,
      borderBlockStart: `${vars.border.width.strong} solid ${vars.color.outline}`,
    },
  },
});
