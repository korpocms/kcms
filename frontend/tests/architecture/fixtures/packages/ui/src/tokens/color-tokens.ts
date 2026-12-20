// Allowed: tokens use primitives.
import { purple700 } from "../primitives/color-primitives";
// Forbidden: tokens never use atoms; layers point downward only.
import { AtomText } from "../atoms/text/atom-text";

export const colorPrimary = `${purple700}${AtomText}`;
