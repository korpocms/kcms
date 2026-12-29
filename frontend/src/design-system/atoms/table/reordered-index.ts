/**
 * The index a dragged entry has after it was dropped before or after
 * another one, or null if it stays where it is.
 */
export function reorderedIndex(
  ids: readonly string[],
  dragged: string,
  target: string,
  position: "before" | "after" | "on",
): number | null {
  const from = ids.indexOf(dragged);
  const to = ids.indexOf(target);
  if (from === -1 || to === -1 || from === to) {
    return null;
  }
  const after = position === "after" ? 1 : 0;
  // Removing the entry first shifts every later index down by one.
  const index = to + after - (from < to ? 1 : 0);
  return index === from ? null : index;
}
