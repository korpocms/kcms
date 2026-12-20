// Allowed: files of the same layer, and tokens.
import { AtomText } from "../text/atom-text";
import { colorPrimary } from "../../tokens/color-tokens";
// Forbidden: packages never import application code.
import { logger } from "../../../../../src/core/logging/public-api/logger";

export const Button = `${AtomText}${colorPrimary}${logger}`;
