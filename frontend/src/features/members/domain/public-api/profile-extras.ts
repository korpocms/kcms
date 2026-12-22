/**
 * A step of the Werdegang that another feature contributes, such as a
 * Charge or a new Leibfux. day is YYYY-MM-DD and orders the steps;
 * dateLabel, such as a semester, replaces the day in the display.
 * category names the source, such as Chargen or Bierfamilie; the filter
 * offers one choice per category. isDischarged marks a Charge the member
 * was discharged from.
 */
export type ProfileExtraEntry = {
  readonly id: string;
  readonly day: string;
  readonly dateLabel: string | null;
  readonly title: string;
  readonly detail: string | null;
  readonly category: string;
  readonly kind: "charge" | "office" | "leib";
  readonly isCurrent: boolean;
  readonly isDischarged: boolean;
};

/**
 * What other features add to a profile: badges in the header, such as
 * the offices of the current semester, and steps of the Werdegang.
 * semesterOf names the semester that contains a YYYY-MM-DD day, with the
 * address of its page if it has one, or null if none is known; the
 * Werdegang shows it instead of the day and links the step to it.
 */
export type ProfileExtras = {
  readonly badges: readonly string[];
  readonly werdegang: readonly ProfileExtraEntry[];
  readonly semesterOf: (
    day: string,
  ) => { readonly name: string; readonly href?: string } | null;
};

/**
 * Nothing added, for profiles without other features.
 */
export const NO_PROFILE_EXTRAS: ProfileExtras = {
  badges: [],
  werdegang: [],
  semesterOf: () => null,
};
