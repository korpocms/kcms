import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// Wide enough for the steps to stand below the name.
export const wide = style({ inlineSize: vars.size.content.sideCard });

// As narrow as on a phone, where the steps start at the edge.
export const narrow = style({ inlineSize: vars.size.menu.width });
