import type { MouseEvent } from "react";

/**
 * A click handler for the capture phase around a link: a plain click
 * calls onOpen instead of following the link, such as to show the page
 * in a panel, while a click with a modifier key, such as to open a new
 * tab, follows the link as usual. Without onOpen, every click follows
 * the link.
 */
export function openInPlace(
  onOpen: (() => void) | undefined,
): ((event: MouseEvent) => void) | undefined {
  if (onOpen === undefined) {
    return undefined;
  }
  return (event) => {
    const modified =
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey;
    if (!modified) {
      event.preventDefault();
      onOpen();
    }
  };
}
