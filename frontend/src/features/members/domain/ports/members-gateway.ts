import type { RequestResult } from "../../../../core/result/public-api/request-result";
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
  searchMembers(
    search: MemberSearch,
    signal: AbortSignal,
  ): Promise<RequestResult<MemberPage>>;
  member(id: string, signal: AbortSignal): Promise<RequestResult<Member>>;
  directory(signal: AbortSignal): Promise<RequestResult<Directory>>;
  /** The status changes of all members from from to before to, oldest first. */
  statusChanges(
    from: string,
    to: string,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly MemberStatusChange[]>>;
  saveDates(
    memberId: string,
    leftAt: string | null,
    diedAt: string | null,
  ): Promise<ChangeOutcome>;
  /** The profile of the member, or with null of the caller's own member. */
  profile(
    id: string | null,
    signal: AbortSignal,
  ): Promise<RequestResult<ProfileOutcome>>;
  saveProfile(
    memberId: string,
    input: ProfileInput,
  ): Promise<SaveProfileOutcome>;
  /** The photo in the variant asked for as a data URL, or null without one. */
  photo(
    memberId: string,
    variant: PhotoVariant,
    signal: AbortSignal,
  ): Promise<RequestResult<string | null>>;
  savePhoto(
    memberId: string,
    base64: string,
    squareBase64: string,
  ): Promise<SavePhotoOutcome>;
  removePhoto(memberId: string): Promise<ChangeOutcome>;
  /** The open tasks of the caller's own profile. */
  tasks(signal: AbortSignal): Promise<RequestResult<ProfileTasks>>;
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
  statuses(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly MemberStatus[]>>;
  saveStatus(status: {
    readonly id: string | null;
    readonly displayName: string;
  }): Promise<SaveOutcome>;
  reorderStatuses(ids: readonly string[]): Promise<ChangeOutcome>;
  deleteStatus(id: string): Promise<ChangeOutcome>;
  accountChoices(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly AccountChoice[]>>;
  linkAccount(
    memberId: string,
    accountId: string | null,
  ): Promise<ChangeOutcome>;
  memberFields(
    memberId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly MemberFieldGroup[]>>;
  saveMemberFields(
    memberId: string,
    groupKey: string,
    values: Readonly<Record<string, string | null>>,
  ): Promise<ChangeOutcome>;
};
