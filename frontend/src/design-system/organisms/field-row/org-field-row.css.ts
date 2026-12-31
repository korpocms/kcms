import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The short field keeps room for a label such as "Beginn (optional)" on a
// phone. Aligned at the top, so a hint or error below one field does not
// move the other.
export const row = style({
  display: "grid",
  gridTemplateColumns: `minmax(0, 1fr) calc(${vars.size.interaction.touch} * 3.25)`,
  alignItems: "start",
  gap: vars.space.element.regular,
});
