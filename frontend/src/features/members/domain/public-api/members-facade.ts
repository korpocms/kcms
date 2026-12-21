import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import { createMembersAssembly } from "../internal/assembly/members-assembly";

/**
 * A member in the list, with the ID of the status in effect today.
 */
export type MemberListEntry = {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly statusId: string | null;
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
};

/**
 * A profile, or that no member is linked to the caller's account.
 */
export type MemberProfileOutcome =
  | { readonly kind: "found"; readonly profile: MemberProfileView }
  | { readonly kind: "no-own-member" };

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
 * A membership status.
 */
export type MembershipStatus = {
  readonly id: string;
  readonly displayName: string;
  readonly sortOrder: number;
  readonly isMember: boolean;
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
 * How a change ended: done, or refused by the server.
 */
export type MembersChangeOutcome = "done" | "refused";

/**
 * How saving ended: done with the ID of the saved one, or refused.
 */
export type MembersSaveOutcome =
  | { readonly outcome: "done"; readonly id: string }
  | { readonly outcome: "refused" };

/**
 * The Members feature for the rest of the frontend (PRD 005): members,
 * their status history, and the statuses. A plain object; app/composition
 * creates it and passes it to the feature's screens.
 */
export type MembersFacade = {
  members(): Promise<readonly MemberListEntry[]>;
  member(id: string): Promise<MemberDetails>;
  /** Creates a member when id is null, otherwise renames it. */
  saveMember(
    id: string | null,
    firstName: string,
    lastName: string,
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
  statuses(): Promise<readonly MembershipStatus[]>;
  /** Creates a status at the end when id is null, otherwise changes it. */
  saveStatus(
    id: string | null,
    displayName: string,
    isMember: boolean,
  ): Promise<MembersSaveOutcome>;
  /** Puts the statuses in the order of the IDs. */
  reorderStatuses(ids: readonly string[]): Promise<MembersChangeOutcome>;
  deleteStatus(id: string): Promise<MembersChangeOutcome>;
  /** Every account, each with the member it is linked to. */
  accountChoices(): Promise<readonly MemberAccountChoice[]>;
  /** Links the account to the member, or removes the link with null. */
  linkAccount(
    memberId: string,
    accountId: string | null,
  ): Promise<MembersChangeOutcome>;
  /** The profile of the member, or with null of the caller's own member. */
  profile(id: string | null): Promise<MemberProfileOutcome>;
  /** The fields other features keep about the member, one group each. */
  memberFields(memberId: string): Promise<readonly MemberFieldGroupView[]>;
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
    members: () => gateway().members(),
    member: (id) => gateway().member(id),
    saveMember: (id, firstName, lastName) =>
      gateway().saveMember(id, firstName.trim(), lastName.trim()),
    deleteMember: (id) => gateway().deleteMember(id),
    addStatusChange: (memberId, statusId, since) =>
      gateway().addStatusChange(memberId, statusId, since),
    updateStatusChange: (memberId, changeId, statusId, since) =>
      gateway().updateStatusChange(memberId, changeId, statusId, since),
    removeStatusChange: (memberId, changeId) =>
      gateway().removeStatusChange(memberId, changeId),
    statuses: () => gateway().statuses(),
    saveStatus: (id, displayName, isMember) =>
      gateway().saveStatus({ id, displayName: displayName.trim(), isMember }),
    reorderStatuses: (ids) => gateway().reorderStatuses(ids),
    deleteStatus: (id) => gateway().deleteStatus(id),
    accountChoices: () => gateway().accountChoices(),
    linkAccount: (memberId, accountId) =>
      gateway().linkAccount(memberId, accountId),
    profile: (id) => gateway().profile(id),
    memberFields: (memberId) => gateway().memberFields(memberId),
    saveMemberFields: (memberId, groupKey, values) =>
      gateway().saveMemberFields(memberId, groupKey, values),
  };
}
