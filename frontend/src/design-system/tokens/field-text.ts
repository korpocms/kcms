import { fontSizes } from "../primitives/typography.ts";

/**
 * The media rule of every text a user types into. iOS Safari zooms into a
 * field whose text is smaller than 16px and stays zoomed after it, which
 * pushes the right edge of the app off the screen. So on touch screens
 * fields use at least this size. Spread it into the field's "@media".
 */
export const touchFieldText = {
  "(pointer: coarse)": { fontSize: fontSizes[16] },
} as const;
