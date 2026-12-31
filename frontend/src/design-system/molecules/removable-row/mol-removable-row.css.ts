import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";
import { themeIndependentValues } from "../../tokens/theme-values.ts";

// Container queries accept no CSS variables in vanilla-extract, so this
// is the value behind the token. The row follows the room it has, not the
// window: a side panel on a phone is narrow, and so is one column of two.
const narrow = `(width < ${themeIndependentValues.size.content.narrow})`;

export const container = style({ containerType: "inline-size" });

// The short field keeps room for a value such as "WS 2014/15" beside the
// chevron of a list. Aligned at the top, so a hint or error below one
// field moves neither the other nor the button. In a narrow row the long
// field would cut its value off, so it takes a line of its own.
export const row = style({
  display: "grid",
  gridTemplateColumns: `calc(${vars.size.interaction.regular} * 3.7) minmax(0, 1fr) auto`,
  gridTemplateAreas: '"short long remove"',
  alignItems: "start",
  gap: vars.space.element.regular,
  "@container": {
    [narrow]: {
      gridTemplateColumns: "minmax(0, 1fr) auto",
      gridTemplateAreas: '"short remove" "long long"',
    },
  },
});

export const short = style({ gridArea: "short", minWidth: 0 });

export const long = style({ gridArea: "long", minWidth: 0 });

// As high as an input and as far down: below a label of one line and the
// gap a field keeps under it. The button stays centred on the input where
// it is higher, such as on a touch screen.
export const remove = style({
  gridArea: "remove",
  display: "flex",
  alignItems: "center",
  blockSize: vars.size.interaction.regular,
  marginBlockStart: `calc(${vars.font.size.label} * ${vars.font.lineHeight.label} + ${vars.space.stack.regular})`,
});
