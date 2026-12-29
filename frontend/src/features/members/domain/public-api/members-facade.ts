import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../../core/result/public-api/request-result";
import { createMembersAssembly } from "../internal/assembly/members-assembly";

/**
 * What to search members for (PRD 011, "Each view searches only its own
 * kind"): every word and phrase must occur in the first name, last name,
 * or nickname, no excluded one may. statuses filters by the status in
 * effect today, by display name as the query language writes it; none
 * adds members without a status, negated keeps those with none of them.
 * Without names and none the status does not matter. offset and limit
 * (at most 200) choose the page.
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
 * A member found, with the ID of the status in effect today. highlights
 * are the parts of "firstName lastName" that matched, as [start, end)
 * ranges in UTF-16 code units, nicknameHighlights the same in the
 * Biername. guessed is true when the name is only written or sounds like
 * the words.
 */
export type FoundMember = {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  /** The Biername, or null. */
  readonly nickname: string | null;
  readonly statusId: string | null;
  /** The day the member left, YYYY-MM-DD, or null. */
  readonly leftAt: string | null;
  /** The day the member died, YYYY-MM-DD, or null. */
  readonly diedAt: string | null;
  readonly highlights: readonly (readonly [start: number, end: number])[];
  readonly nicknameHighlights: readonly (readonly [
    start: number,
    end: number,
  ])[];
  readonly guessed: boolean;
};

/** A page of the members found, with how many were found in all. */
export type FoundMembers = {
  readonly members: readonly FoundMember[];
  readonly total: number;
};

/**
 * The people of the association with the statuses they refer to, as
 * every logged-in user sees them. Those who left or died are included
 * only when includesFormer, as the caller may view members. joinedOn is
 * the day of the first status change, YYYY-MM-DD.
 */
/**
 * A member got a status on a day of the form YYYY-MM-DD. statusRank is
 * the place of the status in the configured order, 0 first.
 */
export type StatusChangeEntry = {
  readonly memberId: string;
  readonly memberName: string;
  readonly statusName: string;
  readonly statusRank: number;
  readonly since: string;
};

export type PersonDirectory = {
  readonly people: readonly {
    readonly id: string;
    readonly firstName: string;
    readonly lastName: string;
    readonly statusId: string | null;
    readonly joinedOn: string | null;
    readonly leftAt: string | null;
    readonly diedAt: string | null;
    readonly nickname: string | null;
    /** Whether a photo is stored; the photo itself loads separately. */
    readonly hasPhoto: boolean;
    /** The next birthday if it falls within a week, YYYY-MM-DD, or null. */
    readonly nextBirthday: string | null;
  }[];
  readonly statuses: readonly MembershipStatus[];
  readonly includesFormer: boolean;
};

/**
 * The frame of a member's profile page: the name, the display name of the
 * status today, and whether it is the caller's own member.
 */
export type MemberProfileView = {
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
  readonly addresses: readonly MemberAddressView[];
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
export type MemberAddressView = {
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
export type MemberProfileInput = {
  readonly nickname: string | null;
  readonly birthDate: string | null;
  readonly birthPlace: string | null;
  readonly vita: string | null;
  readonly email: string | null;
  readonly mobile: string | null;
  readonly phone: string | null;
  readonly addresses: readonly MemberAddressView[];
};

/**
 * How saving the profile data ended: saved with the new profile, or
 * refused with the reason the server gave.
 */
export type SaveMemberProfileOutcome =
  | { readonly kind: "saved"; readonly profile: MemberProfileView }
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

/**
 * A member's whole photo, or the square the member cut from it for lists
 * and small pictures.
 */
export type MemberPhotoVariant = "original" | "square";

/**
 * How saving a photo ended.
 */
export type SaveMemberPhotoOutcome =
  | { readonly kind: "done" }
  | { readonly kind: "unsupported-image" }
  | { readonly kind: "too-large" }
  | { readonly kind: "refused" }
  | RequestFailure;

/**
 * A profile, or that no member is linked to the caller's account.
 */
export type MemberProfileOutcome =
  | { readonly kind: "found"; readonly profile: MemberProfileView }
  | { readonly kind: "no-own-member" }
  /** No such member, or one the caller may not see; the two look the same. */
  | { readonly kind: "not-found" };

/**
 * A member with its status changes, oldest first; since is YYYY-MM-DD.
 */
export type MemberDetails = {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly statusChanges: readonly {
    readonly id: string;
    readonly statusId: string;
    readonly since: string;
  }[];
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
export type MemberAccountChoice = {
  readonly id: string;
  readonly displayName: string;
  readonly email: string;
  readonly memberId: string | null;
};

/**
 * The status a new member has from a date on, in the form YYYY-MM-DD.
 */
export type FirstStatus = {
  readonly statusId: string;
  readonly since: string;
};

/**
 * A membership status.
 */
export type MembershipStatus = {
  readonly id: string;
  readonly displayName: string;
  readonly sortOrder: number;
};

/**
 * One field another feature keeps about a member. pattern and maxLength
 * only let the editor warn early; the feature decides. required applies
 * within that feature's own data.
 */
export type MemberFieldView = {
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
export type MemberFieldGroupView = {
  readonly key: string;
  readonly title: string;
  readonly fields: readonly MemberFieldView[];
  readonly links: readonly { readonly label: string; readonly url: string }[];
};

/**
 * How a change ended: done, or refused by the server, which names the
 * refusal when the member's account may not lose its member (PRD 005).
 */
export type MembersChangeOutcome =
  | { readonly kind: "done" }
  | { readonly kind: "refused" }
  | { readonly kind: "account-needs-member" }
  | RequestFailure;

/**
 * One open task of the caller's own profile (PRD 005): something it lacks,
 * or an address or the e-mail address to confirm a year after it was last
 * confirmed or changed. addressIndex counts the addresses of the profile
 * from 0.
 */
export type MemberProfileTask =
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

/**
 * The caller's own member, null without one, and its open tasks; empty
 * for callers who may not change their own profile.
 */
export type MemberProfileTasks = {
  readonly memberId: string | null;
  readonly tasks: readonly MemberProfileTask[];
};

/**
 * How saving ended: done with the ID of the saved one, or refused.
 */
export type MembersSaveOutcome =
  | { readonly kind: "done"; readonly id: string }
  | { readonly kind: "refused" }
  | RequestFailure;

/**
 * The Members feature for the rest of the frontend (PRD 005): members,
 * their status history, and the statuses. A plain object; app/composition
 * creates it and passes it to the feature's screens. Every read ends when
 * its signal cancels it.
 */
export type MembersFacade = {
  /** A page of the members a search finds, in the order it asks for. */
  searchMembers(
    search: MemberSearch,
    signal: AbortSignal,
  ): Promise<RequestResult<FoundMembers>>;
  member(
    id: string,
    signal: AbortSignal,
  ): Promise<RequestResult<MemberDetails>>;
  directory(signal: AbortSignal): Promise<RequestResult<PersonDirectory>>;
  /**
   * The status changes of all members from from to before to, each
   * YYYY-MM-DD, oldest first. Like the directory, those who left or died
   * are left out without members.view.
   */
  statusChanges(
    from: string,
    to: string,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly StatusChangeEntry[]>>;
  /** Sets the days the member left and died; null clears one. */
  saveDates(
    memberId: string,
    leftAt: string | null,
    diedAt: string | null,
  ): Promise<MembersChangeOutcome>;
  /**
   * Creates a member with its first status when id is null, otherwise
   * renames it and ignores the status.
   */
  saveMember(
    id: string | null,
    firstName: string,
    lastName: string,
    status?: FirstStatus,
  ): Promise<MembersChangeOutcome>;
  deleteMember(id: string): Promise<MembersChangeOutcome>;
  addStatusChange(
    memberId: string,
    statusId: string,
    since: string,
  ): Promise<MembersChangeOutcome>;
  /** Corrects the status and date of a recorded change. */
  updateStatusChange(
    memberId: string,
    changeId: string,
    statusId: string,
    since: string,
  ): Promise<MembersChangeOutcome>;
  removeStatusChange(
    memberId: string,
    changeId: string,
  ): Promise<MembersChangeOutcome>;
  statuses(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly MembershipStatus[]>>;
  /** Creates a status at the end when id is null, otherwise changes it. */
  saveStatus(
    id: string | null,
    displayName: string,
  ): Promise<MembersSaveOutcome>;
  /** Puts the statuses in the order of the IDs. */
  reorderStatuses(ids: readonly string[]): Promise<MembersChangeOutcome>;
  deleteStatus(id: string): Promise<MembersChangeOutcome>;
  /** Every account, each with the member it is linked to. */
  accountChoices(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly MemberAccountChoice[]>>;
  /** Links the account to the member, or removes the link with null. */
  linkAccount(
    memberId: string,
    accountId: string | null,
  ): Promise<MembersChangeOutcome>;
  /** The profile of the member, or with null of the caller's own member. */
  profile(
    id: string | null,
    signal: AbortSignal,
  ): Promise<RequestResult<MemberProfileOutcome>>;
  /** Saves the profile data; empty texts clear a field. */
  saveProfile(
    memberId: string,
    input: MemberProfileInput,
  ): Promise<SaveMemberProfileOutcome>;
  /**
   * The member's photo in the variant asked for as a data URL, or null
   * without one. A photo stored before members cut a square stands in
   * for its square.
   */
  photo(
    memberId: string,
    variant: MemberPhotoVariant,
    signal: AbortSignal,
  ): Promise<RequestResult<string | null>>;
  /**
   * Stores a JPEG, PNG, or WebP image and a square image cut from it,
   * both given in base64.
   */
  savePhoto(
    memberId: string,
    base64: string,
    squareBase64: string,
  ): Promise<SaveMemberPhotoOutcome>;
  removePhoto(memberId: string): Promise<MembersChangeOutcome>;
  /** The open tasks of the caller's own profile. */
  tasks(signal: AbortSignal): Promise<RequestResult<MemberProfileTasks>>;
  /**
   * Confirms that the address at the index, counted from 0, is still
   * right, as of today.
   */
  confirmAddress(
    memberId: string,
    index: number,
  ): Promise<MembersChangeOutcome>;
  /** Confirms that the e-mail address is still right, as of today. */
  confirmEmail(memberId: string): Promise<MembersChangeOutcome>;
  /** The fields other features keep about the member, one group each. */
  memberFields(
    memberId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly MemberFieldGroupView[]>>;
  /** Saves the values of one group by field key; null clears a field. */
  saveMemberFields(
    memberId: string,
    groupKey: string,
    values: Readonly<Record<string, string | null>>,
  ): Promise<MembersChangeOutcome>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createMembersFacade(rpc: RpcClient): MembersFacade {
  const assembly = createMembersAssembly(rpc);
  const gateway = () => assembly.gateway();
  return {
    searchMembers: (search, signal) => gateway().searchMembers(search, signal),
    member: (id, signal) => gateway().member(id, signal),
    directory: (signal) => gateway().directory(signal),
    statusChanges: (from, to, signal) =>
      gateway().statusChanges(from, to, signal),
    saveDates: (memberId, leftAt, diedAt) =>
      gateway().saveDates(memberId, leftAt, diedAt),
    saveMember: (id, firstName, lastName, status) =>
      gateway().saveMember(id, firstName.trim(), lastName.trim(), status),
    deleteMember: (id) => gateway().deleteMember(id),
    addStatusChange: (memberId, statusId, since) =>
      gateway().addStatusChange(memberId, statusId, since),
    updateStatusChange: (memberId, changeId, statusId, since) =>
      gateway().updateStatusChange(memberId, changeId, statusId, since),
    removeStatusChange: (memberId, changeId) =>
      gateway().removeStatusChange(memberId, changeId),
    statuses: (signal) => gateway().statuses(signal),
    saveStatus: (id, displayName) =>
      gateway().saveStatus({ id, displayName: displayName.trim() }),
    reorderStatuses: (ids) => gateway().reorderStatuses(ids),
    deleteStatus: (id) => gateway().deleteStatus(id),
    accountChoices: (signal) => gateway().accountChoices(signal),
    linkAccount: (memberId, accountId) =>
      gateway().linkAccount(memberId, accountId),
    profile: (id, signal) => gateway().profile(id, signal),
    saveProfile: (memberId, input) => gateway().saveProfile(memberId, input),
    photo: (memberId, variant, signal) =>
      gateway().photo(memberId, variant, signal),
    savePhoto: (memberId, base64, squareBase64) =>
      gateway().savePhoto(memberId, base64, squareBase64),
    removePhoto: (memberId) => gateway().removePhoto(memberId),
    tasks: (signal) => gateway().tasks(signal),
    confirmAddress: (memberId, index) =>
      gateway().confirmAddress(memberId, index),
    confirmEmail: (memberId) => gateway().confirmEmail(memberId),
    memberFields: (memberId, signal) =>
      gateway().memberFields(memberId, signal),
    saveMemberFields: (memberId, groupKey, values) =>
      gateway().saveMemberFields(memberId, groupKey, values),
  };
}
