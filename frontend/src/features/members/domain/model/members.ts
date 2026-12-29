import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * The frame of a member's profile page: the name, the display name of the
 * status today, and whether it is the caller's own member.
 */
export type MemberProfile = {
  readonly id: string;
  readonly name: string;
  readonly status: string | null;
  readonly isOwn: boolean;
  /** The Spitzname, or null. */
  readonly nickname: string | null;
  /** YYYY-MM-DD, or null. */
  readonly birthDate: string | null;
  readonly birthPlace: string | null;
  /** Markdown, or null. */
  readonly vita: string | null;
  readonly email: string | null;
  readonly mobile: string | null;
  readonly phone: string | null;
  /** At most four, in their order. */
  readonly addresses: readonly MemberAddress[];
  /** The statuses with the day each began, YYYY-MM-DD, oldest first. */
  readonly statusHistory: readonly {
    readonly statusName: string;
    readonly since: string;
  }[];
  readonly hasPhoto: boolean;
  /** Whether the caller may change the profile data; for display only. */
  readonly canEdit: boolean;
  /** Whether the member's account administers the CMS. */
  readonly isAdministrator: boolean;
};

/**
 * One of up to four addresses, split into the parts geocoders return;
 * label is free text such as Heimatanschrift, country its name
 * such as Deutschland.
 */
export type MemberAddress = {
  readonly label: string;
  readonly supplement: string | null;
  readonly street: string;
  readonly houseNumber: string | null;
  readonly postcode: string;
  readonly city: string;
  readonly region: string | null;
  readonly country: string;
  readonly latitude: number | null;
  readonly longitude: number | null;
};

/**
 * The profile data of a member as saved; empty texts clear a field.
 */
export type ProfileInput = {
  readonly nickname: string | null;
  readonly birthDate: string | null;
  readonly birthPlace: string | null;
  readonly vita: string | null;
  readonly email: string | null;
  readonly mobile: string | null;
  readonly phone: string | null;
  readonly addresses: readonly MemberAddress[];
};

/**
 * How saving the profile data ended: saved with the new profile, or
 * refused with the reason the server gave.
 */
export type SaveProfileOutcome =
  | { readonly kind: "saved"; readonly profile: MemberProfile }
  | {
      readonly kind: "refused";
      readonly reason:
        | "unknown-member"
        | "invalid-email"
        | "invalid-phone"
        | "invalid-birth-date"
        | "too-many-addresses"
        | "invalid-address"
        | "too-long";
    }
  | RequestFailure;

/** A member's whole photo, or the square cut from it for small pictures. */
export type PhotoVariant = "original" | "square";

/**
 * How saving a photo ended.
 */
export type SavePhotoOutcome =
  | { readonly kind: "done" }
  | { readonly kind: "unsupported-image" }
  | { readonly kind: "too-large" }
  | { readonly kind: "refused" }
  | RequestFailure;

/**
 * A profile, or that no member is linked to the caller's account.
 */
export type ProfileOutcome =
  | { readonly kind: "found"; readonly profile: MemberProfile }
  | { readonly kind: "no-own-member" }
  /** No such member, or one the caller may not see; the two look the same. */
  | { readonly kind: "not-found" };

/**
 * What to search members for (PRD 011): every word and phrase must occur
 * in a name, no excluded one may. statuses filters by the status today:
 * by display name, none for members without one, negated for members
 * with none of them; without names and none the status does not matter.
 * The page starts at offset and holds at most limit members.
 */
export type MemberSearch = {
  readonly words: readonly string[];
  readonly phrases: readonly string[];
  readonly excluded: readonly string[];
  readonly statuses: {
    readonly names: readonly string[];
    readonly none: boolean;
    readonly negated: boolean;
  };
  readonly sort: {
    readonly field: "relevance" | "name" | "status";
    readonly direction: "asc" | "desc";
  };
  readonly offset: number;
  readonly limit: number;
};

/**
 * A member found, with the ID of the status in effect today, or null,
 * and the parts of "firstName lastName" and of the nickname that matched
 * as [start, end) ranges in UTF-16 code units. guessed is true when the
 * name is only written or sounds like the words.
 */
export type MemberHit = {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly nickname: string | null;
  readonly statusId: string | null;
  /** The day the member left, YYYY-MM-DD, or null. */
  readonly leftAt: string | null;
  /** The day the member died, YYYY-MM-DD, or null. */
  readonly diedAt: string | null;
  readonly highlights: readonly (readonly [number, number])[];
  readonly nicknameHighlights: readonly (readonly [number, number])[];
  readonly guessed: boolean;
};

/** A page of the members found, with how many were found in all. */
export type MemberPage = {
  readonly members: readonly MemberHit[];
  readonly total: number;
};

/**
 * A person as every logged-in user sees them, with the day of the first
 * status change as joinedOn.
 */
export type DirectoryPerson = {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly statusId: string | null;
  readonly joinedOn: string | null;
  /** The day the member left, YYYY-MM-DD, or null. */
  readonly leftAt: string | null;
  /** The day the member died, YYYY-MM-DD, or null. */
  readonly diedAt: string | null;
  readonly nickname: string | null;
  /** Whether a photo is stored; the photo itself loads separately. */
  readonly hasPhoto: boolean;
  /** The next birthday if it falls within a week, YYYY-MM-DD, or null. */
  readonly nextBirthday: string | null;
};

/**
 * The people with the statuses they refer to. Those who left or died are
 * included only when includesFormer, as the caller may view members.
 */
export type Directory = {
  readonly people: readonly DirectoryPerson[];
  readonly statuses: readonly MemberStatus[];
  readonly includesFormer: boolean;
};

/**
 * A member got a status on a day of the form YYYY-MM-DD. statusRank is
 * the place of the status in the configured order, 0 first.
 */
export type MemberStatusChange = {
  readonly memberId: string;
  readonly memberName: string;
  readonly statusName: string;
  readonly statusRank: number;
  readonly since: string;
};

/**
 * The status a new member has from a date on, in the form YYYY-MM-DD.
 */
export type FirstStatus = {
  readonly statusId: string;
  readonly since: string;
};

/**
 * A member has a status from a date on, in the form YYYY-MM-DD.
 */
export type StatusChange = {
  readonly id: string;
  readonly statusId: string;
  readonly since: string;
};

/**
 * A member with its status changes, oldest first.
 */
export type Member = {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly statusChanges: readonly StatusChange[];
  /** The account linked to the member, or null. */
  readonly accountId: string | null;
  /** Whether the caller may record, correct, and remove status changes; for display only. */
  readonly canManageStatusChanges: boolean;
  /** The day the member left, YYYY-MM-DD, or null. */
  readonly leftAt: string | null;
  /** The day the member died, YYYY-MM-DD, or null. */
  readonly diedAt: string | null;
};

/**
 * An account a member can be linked to, with the member it is linked to,
 * or null.
 */
export type AccountChoice = {
  readonly id: string;
  readonly displayName: string;
  readonly email: string;
  readonly memberId: string | null;
};

/**
 * A membership status, such as Fux or Alter Herr.
 */
export type MemberStatus = {
  readonly id: string;
  readonly displayName: string;
  readonly sortOrder: number;
};

/**
 * How a change ended: done, or refused by the server, for example because
 * a status change still uses a status, or because the member's account
 * may not lose its member (PRD 005).
 */
export type ChangeOutcome =
  | { readonly kind: "done" }
  | { readonly kind: "refused" }
  | { readonly kind: "account-needs-member" }
  | RequestFailure;

/**
 * One open task of the caller's own profile; addressIndex counts the
 * addresses of the profile from 0.
 */
export type ProfileTask =
  | { readonly kind: "address-missing" }
  | { readonly kind: "photo-missing" }
  | { readonly kind: "contact-missing" }
  | {
      readonly kind: "confirm-address";
      readonly addressIndex: number;
      readonly addressLabel: string;
      readonly addressText: string;
    }
  | { readonly kind: "confirm-email"; readonly email: string };

/** The caller's own member, null without one, and its open tasks. */
export type ProfileTasks = {
  readonly memberId: string | null;
  readonly tasks: readonly ProfileTask[];
};

/**
 * How saving ended: done with the ID of the saved one, or refused.
 */
export type SaveOutcome =
  | { readonly kind: "done"; readonly id: string }
  | { readonly kind: "refused" }
  | RequestFailure;

/**
 * One field another feature keeps about a member. pattern and maxLength
 * only let the editor warn early; the feature decides. required applies
 * within that feature's own data.
 */
export type MemberField = {
  readonly key: string;
  readonly label: string;
  readonly type: "text" | "number" | "date" | "email" | "url";
  readonly required: boolean;
  readonly maxLength: number;
  readonly pattern: string | null;
  readonly hint: string | null;
  readonly value: string | null;
};

/**
 * The fields of one feature about a member, with links it offers.
 */
export type MemberFieldGroup = {
  readonly key: string;
  readonly title: string;
  readonly fields: readonly MemberField[];
  readonly links: readonly { readonly label: string; readonly url: string }[];
};
