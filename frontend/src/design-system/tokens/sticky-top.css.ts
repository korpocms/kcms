import { createVar, fallbackVar } from "@vanilla-extract/css";
import { vars } from "./contract.css.ts";

// A length of zero that calc() can add to other lengths; a bare 0 has no
// unit, and the tokens hold no zero length.
const zero = `calc(${vars.border.width.regular} * 0)`;

/**
 * How far below the top of the window the page's content begins, such as
 * below the top bar of the app on a phone that stays in view. Set by the
 * frame of the page around it.
 */
export const pageTopVar = createVar();

/** The value of pageTopVar where nothing stays at the top. */
export const noPageTop = zero;

/**
 * Where a part of the content that sticks while the page scrolls stops:
 * below what the frame of the page keeps at the top. Unset, the top of
 * the window.
 */
export const stickyTop = fallbackVar(pageTopVar, zero);
