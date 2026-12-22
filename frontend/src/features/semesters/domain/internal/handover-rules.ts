/** The shortest handover period in days: none, the hard boundaries. */
export const MIN_HANDOVER_DAYS = 0;

/** The longest handover period in days. */
export const MAX_HANDOVER_DAYS = 90;

/**
 * The handover period the text names, in whole days, or null when the
 * backend would refuse it: no whole number, or outside 0 to 90.
 */
export function handoverDaysOf(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,3}$/.test(trimmed)) {
    return null;
  }
  const days = Number(trimmed);
  return days >= MIN_HANDOVER_DAYS && days <= MAX_HANDOVER_DAYS ? days : null;
}
