import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// The short field keeps room for a value such as "WS 2014/15" beside the
// chevron of a list, also on a phone. Aligned at the top, so a hint or
// error below one field moves neither the other nor the button.
export const row = style({
  display: "grid",
  gridTemplateColumns: `calc(${vars.size.interaction.regular} * 3.7) minmax(0, 1fr) auto`,
  alignItems: "start",
  gap: vars.space.element.regular,
});

// As high as an input and as far down: below a label of one line and the
// gap a field keeps under it. The button stays centred on the input where
// it is higher, such as on a touch screen.
export const remove = style({
  display: "flex",
  alignItems: "center",
  blockSize: vars.size.interaction.regular,
  marginBlockStart: `calc(${vars.font.size.label} * ${vars.font.lineHeight.label} + ${vars.space.stack.regular})`,
});
