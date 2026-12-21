// Allowed: files of the same layer, and tokens.
import { AtomText } from "../text/atom-text";
import { colorPrimary } from "../../tokens/color-tokens";
// Forbidden: the design system never imports application code.
import { logger } from "../../../core/logging/public-api/logger";

export const Button = `${AtomText}${colorPrimary}${logger}`;
