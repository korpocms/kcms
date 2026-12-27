import type {
  AccountChoice,
  ChangeOutcome,
  Directory,
  FirstStatus,
  Member,
  MemberFieldGroup,
  MemberStatus,
  MemberStatusChange,
  MemberPage,
  MemberSearch,
  PhotoVariant,
  ProfileInput,
  ProfileOutcome,
  ProfileTasks,
  SavePhotoOutcome,
  SaveProfileOutcome,
  SaveOutcome,
} from "../model/members";

/**
 * The Members operations of the API, which the data access layer
 * implements.
 */
export type MembersGateway = {
  searchMembers(search: MemberSearch): Promise<MemberPage>;
  member(id: string): Promise<Member>;
  directory(): Promise<Directory>;
  /** The status changes of all members from from to before to, oldest first. */
  statusChanges(
    from: string,
    to: string,
  ): Promise<readonly MemberStatusChange[]>;
  saveDates(
    memberId: string,
    leftAt: string | null,
    diedAt: string | null,
  ): Promise<ChangeOutcome>;
  /** The profile of the member, or with null of the caller's own member. */
  profile(id: string | null): Promise<ProfileOutcome>;
  saveProfile(
    memberId: string,
    input: ProfileInput,
  ): Promise<SaveProfileOutcome>;
  /** The photo in the variant asked for as a data URL, or null without one. */
  photo(memberId: string, variant: PhotoVariant): Promise<string | null>;
  savePhoto(
    memberId: string,
    base64: string,
    squareBase64: string,
  ): Promise<SavePhotoOutcome>;
  removePhoto(memberId: string): Promise<ChangeOutcome>;
  /** The open tasks of the caller's own profile. */
  tasks(): Promise<ProfileTasks>;
  /** Confirms the address at the index, counted from 0, as of today. */
  confirmAddress(memberId: string, index: number): Promise<ChangeOutcome>;
  /** Confirms the e-mail address as of today. */
  confirmEmail(memberId: string): Promise<ChangeOutcome>;
  saveMember(
    id: string | null,
    firstName: string,
    lastName: string,
    status?: FirstStatus,
  ): Promise<ChangeOutcome>;
  deleteMember(id: string): Promise<ChangeOutcome>;
  addStatusChange(
    memberId: string,
    statusId: string,
    since: string,
  ): Promise<ChangeOutcome>;
  updateStatusChange(
    memberId: string,
    changeId: string,
    statusId: string,
    since: string,
  ): Promise<ChangeOutcome>;
  removeStatusChange(
    memberId: string,
    changeId: string,
  ): Promise<ChangeOutcome>;
  statuses(): Promise<readonly MemberStatus[]>;
  saveStatus(status: {
    readonly id: string | null;
    readonly displayName: string;
  }): Promise<SaveOutcome>;
  reorderStatuses(ids: readonly string[]): Promise<ChangeOutcome>;
  deleteStatus(id: string): Promise<ChangeOutcome>;
  accountChoices(): Promise<readonly AccountChoice[]>;
  linkAccount(
    memberId: string,
    accountId: string | null,
  ): Promise<ChangeOutcome>;
  memberFields(memberId: string): Promise<readonly MemberFieldGroup[]>;
  saveMemberFields(
    memberId: string,
    groupKey: string,
    values: Readonly<Record<string, string | null>>,
  ): Promise<ChangeOutcome>;
};
