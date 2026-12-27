/** Only the milestone birthdays, or every birthday. */
export type BirthdayKind = "milestones" | "all";

/**
 * A member turns age on a day of the form YYYY-MM-DD.
 */
export type Birthday = {
  readonly memberId: string;
  readonly name: string;
  readonly date: string;
  readonly age: number;
};
