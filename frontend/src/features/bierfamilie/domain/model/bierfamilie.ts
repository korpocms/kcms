import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * A Leibbursch or a Leibfux: the member, the display name, and the day of
 * the form YYYY-MM-DD the link began.
 */
export type Relative = {
  readonly memberId: string;
  readonly name: string;
  readonly since: string;
};

/**
 * The Bierfamilie section of a member's profile: the Leibbursch, null
 * without one, the Leibfüchse, oldest link first, and whether the caller
 * may change the Leibbursch.
 */
export type BierfamilieProfile = {
  readonly leibbursch: Relative | null;
  readonly leibfuechse: readonly Relative[];
  readonly canEditLeibbursch: boolean;
};

/**
 * The section, or that the caller may not see it.
 */
export type BierfamilieProfileOutcome =
  | { readonly kind: "visible"; readonly profile: BierfamilieProfile }
  | { readonly kind: "hidden" };

/**
 * How saving a Leibbursch ended: saved, refused because the Leibbursch is
 * not a member, is the member, or the day is missing, or a failed request.
 */
export type LeibburschSaveOutcome =
  | { readonly kind: "saved"; readonly profile: BierfamilieProfile }
  | { readonly kind: "unknown-member" }
  | { readonly kind: "self-as-leibbursch" }
  | { readonly kind: "missing-since" }
  | RequestFailure;

/**
 * A member became the Leibfux of a Leibbursch on a day of the form
 * YYYY-MM-DD.
 */
export type LeibLink = {
  readonly leibfuxId: string;
  readonly leibfuxName: string;
  readonly leibburschId: string;
  readonly leibburschName: string;
  readonly since: string;
};

/**
 * A member that can be chosen as Leibbursch.
 */
export type LeibburschChoice = {
  readonly memberId: string;
  readonly name: string;
};

/** Something the caller's own Bierfamilie lacks. */
export type BierfamilieTask = { readonly kind: "leibbursch-missing" };
