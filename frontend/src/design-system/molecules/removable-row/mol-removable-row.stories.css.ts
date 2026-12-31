import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// As narrow as the content of a side panel on a phone.
export const narrow = style({ inlineSize: vars.size.menu.width });

// As wide as the content of a side panel on a larger screen, where both
// fields fit on one line.
export const wide = style({ inlineSize: vars.size.content.sideCard });
