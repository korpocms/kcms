import { createVar, fallbackVar } from "@vanilla-extract/css";
import { vars } from "./contract.css.ts";

// A length of zero that calc() can add to other lengths; a bare 0 has no
// unit, and the tokens hold no zero length.
const zero = `calc(${vars.border.width.regular} * 0)`;

/**
 * Where a sticking part of the content stops, measured from the top of
 * the box the page scrolls in: below the top bar of the app on a phone
 * that stays in view, or, in the page card, at the card's top edge above
 * its padding. Set by the frame of the page around it.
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

/**
 * How tall the page's content is in view: the height its box shows, less
 * what stays at its top and the box's padding. Set by the frame of the
 * page around it; unset, the full window.
 */
export const pageViewHeightVar = createVar();

export const pageViewHeight = fallbackVar(
  pageViewHeightVar,
  vars.size.page.minHeight,
);
