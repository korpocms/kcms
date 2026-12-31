import { style } from "@vanilla-extract/css";
import { vars } from "../../tokens/contract.css.ts";

// As narrow as the content of a side panel on a phone.
export const narrow = style({ inlineSize: vars.size.menu.width });
