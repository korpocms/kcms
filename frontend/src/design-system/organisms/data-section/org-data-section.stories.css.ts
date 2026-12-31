import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Wide enough for the label beside the value.
export const wide = style({ inlineSize: vars.size.content.sideCard });

// So narrow that the value stands below its label.
export const narrow = style({ inlineSize: vars.size.menu.width });
