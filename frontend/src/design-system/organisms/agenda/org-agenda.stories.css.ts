import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// About as wide as the agenda on a phone.
export const phone = style({ inlineSize: vars.size.menu.width });
