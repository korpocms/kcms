import {
  type CallOptions,
  RequestPriority,
} from "../../../core/network/public-api/request-options";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../core/result/public-api/request-result";
import type {
  AccountChoice,
  ChangeOutcome,
  Directory,
  Member,
  MemberFieldGroup,
  MemberStatus,
  MemberStatusChange,
  MemberPage,
  MemberSearch,
  ProfileOutcome,
  ProfileTask,
  ProfileTasks,
  SavePhotoOutcome,
  SaveProfileOutcome,
  SaveOutcome,
} from "../domain/model/members";
import type { MembersGateway } from "../domain/ports/members-gateway";
import type { components, operations } from "./members-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const UNPROCESSABLE = 422;
const UNKNOWN_MEMBER = 1;
const NO_OWN_MEMBER = 10;
/** MembersErrorCode AccountNeedsMember of the Members API spec. */
const ACCOUNT_NEEDS_MEMBER = 22;

/** The business error codes of saving profile data and photos. */
const PROFILE_REFUSALS: Readonly<
  Record<number, Extract<SaveProfileOutcome, { kind: "refused" }>["reason"]>
> = {
  1: "unknown-member",
  11: "invalid-email",
  19: "invalid-phone",
  12: "invalid-birth-date",
  13: "too-many-addresses",
  14: "invalid-address",
  15: "too-long",
};
const NO_PHOTO = 16;
const UNSUPPORTED_IMAGE = 17;
const PHOTO_TOO_LARGE = 18;

/** Sent once: a repetition could create the member or status twice. */
const ONCE = { retries: 0 };

/**
 * The MembersGateway on the Members operations of the API (PRD 005).
 * Business errors become a refused outcome; every other failure is
 * passed on.
 */
export function createMembersApiGateway(rpc: RpcClient): MembersGateway {
  const change = async <Operation extends keyof operations>(
    operation: Operation,
    body: Body<Operation>,
    options?: CallOptions,
  ): Promise<ChangeOutcome> => {
    const result = await rpc.call<unknown>(operation, body, options);
    if (result.kind === "success") {
      return { kind: "done" };
    }
    if (result.kind !== "serverError" || result.status !== UNPROCESSABLE) {
      return result;
    }
    return result.code === ACCOUNT_NEEDS_MEMBER
      ? { kind: "account-needs-member" }
      : { kind: "refused" };
  };
  return {
    async searchMembers(
      search: MemberSearch,
      signal,
    ): Promise<RequestResult<MemberPage>> {
      const body: Body<"v1/members.search"> = search;
      const result = await rpc.call<Schemas["MemberSearchResult"]>(
        "v1/members.search",
        body,
        { signal },
      );
      if (result.kind !== "success") {
        return result;
      }
      return {
        kind: "success",
        data: {
          members: result.data.members.map((member) => ({
            ...member,
            highlights: member.highlights.map(
              ([start = 0, end = 0]) => [start, end] as const,
            ),
            nicknameHighlights: member.nicknameHighlights.map(
              ([start = 0, end = 0]) => [start, end] as const,
            ),
          })),
          total: result.data.total,
        },
      };
    },
    member(id, signal): Promise<RequestResult<Member>> {
      const body: Body<"v1/members.get"> = { id };
      return rpc.call<Schemas["Member"]>("v1/members.get", body, { signal });
    },
    async statusChanges(
      from,
      to,
      signal,
    ): Promise<RequestResult<readonly MemberStatusChange[]>> {
      const body: Body<"v1/members.statusChanges.list"> = { from, to };
      const result = await rpc.call<Schemas["StatusChangeFeed"]>(
        "v1/members.statusChanges.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.changes }
        : result;
    },
    directory(signal): Promise<RequestResult<Directory>> {
      const body: Body<"v1/members.directory"> = {};
      return rpc.call<Schemas["Directory"]>("v1/members.directory", body, {
        signal,
      });
    },
    saveDates(memberId, leftAt, diedAt) {
      return change("v1/members.dates.save", { memberId, leftAt, diedAt });
    },
    async saveProfile(memberId, input): Promise<SaveProfileOutcome> {
      const body: Body<"v1/members.profile.save"> = {
        memberId,
        ...input,
        addresses: [...input.addresses],
      };
      const result = await rpc.call<Schemas["MemberProfile"]>(
        "v1/members.profile.save",
        body,
      );
      if (result.kind === "success") {
        return { kind: "saved", profile: result.data };
      }
      const reason =
        result.kind === "serverError" && result.code !== null
          ? PROFILE_REFUSALS[result.code]
          : undefined;
      return reason === undefined ? result : { kind: "refused", reason };
    },
    async photo(
      memberId,
      variant,
      signal,
    ): Promise<RequestResult<string | null>> {
      const operation =
        variant === "square"
          ? "v1/members.photo.square.get"
          : "v1/members.photo.get";
      const body: Body<typeof operation> = { id: memberId };
      const result = await rpc.call<Schemas["Photo"]>(operation, body, {
        signal,
        priority: RequestPriority.Background,
      });
      if (result.kind === "success") {
        const photo = result.data;
        return {
          kind: "success",
          data: `data:${photo.mediaType};base64,${photo.data}`,
        };
      }
      return result.kind === "serverError" && result.code === NO_PHOTO
        ? { kind: "success", data: null }
        : result;
    },
    async savePhoto(memberId, base64, squareBase64): Promise<SavePhotoOutcome> {
      const body: Body<"v1/members.photo.save"> = {
        memberId,
        data: base64,
        square: squareBase64,
      };
      const result = await rpc.call<unknown>("v1/members.photo.save", body);
      if (result.kind === "success") {
        return { kind: "done" };
      }
      if (result.kind !== "serverError") {
        return result;
      }
      switch (result.code) {
        case UNSUPPORTED_IMAGE:
          return { kind: "unsupported-image" };
        case PHOTO_TOO_LARGE:
          return { kind: "too-large" };
        default:
          return result.status === UNPROCESSABLE ? { kind: "refused" } : result;
      }
    },
    removePhoto(memberId) {
      return change("v1/members.photo.remove", { id: memberId });
    },
    async tasks(signal): Promise<RequestResult<ProfileTasks>> {
      const body: Body<"v1/members.tasks.list"> = {};
      const result = await rpc.call<Schemas["MemberTaskList"]>(
        "v1/members.tasks.list",
        body,
        { signal },
      );
      if (result.kind !== "success") {
        return result;
      }
      return {
        kind: "success",
        data: {
          memberId: result.data.memberId,
          tasks: result.data.tasks.map((task): ProfileTask => {
            switch (task.kind) {
              case "confirm-address":
                return {
                  kind: task.kind,
                  addressIndex: task.addressIndex ?? 0,
                  addressLabel: task.addressLabel ?? "",
                  addressText: task.addressText ?? "",
                };
              case "confirm-email":
                return { kind: task.kind, email: task.email ?? "" };
              default:
                return { kind: task.kind };
            }
          }),
        },
      };
    },
    confirmAddress(memberId, index) {
      return change("v1/members.address.confirm", { id: memberId, index });
    },
    confirmEmail(memberId) {
      return change("v1/members.email.confirm", { id: memberId });
    },
    async profile(id, signal): Promise<RequestResult<ProfileOutcome>> {
      const body: Body<"v1/members.profile.get"> = { id };
      const result = await rpc.call<Schemas["MemberProfile"]>(
        "v1/members.profile.get",
        body,
        { signal },
      );
      if (result.kind === "success") {
        return {
          kind: "success",
          data: { kind: "found", profile: result.data },
        };
      }
      if (result.kind !== "serverError") {
        return result;
      }
      switch (result.code) {
        case NO_OWN_MEMBER:
          return { kind: "success", data: { kind: "no-own-member" } };
        case UNKNOWN_MEMBER:
          return { kind: "success", data: { kind: "not-found" } };
        default:
          return result;
      }
    },
    saveMember(id, firstName, lastName, status) {
      return change(
        "v1/members.save",
        { id, firstName, lastName, status },
        ONCE,
      );
    },
    deleteMember(id) {
      return change("v1/members.delete", { id });
    },
    addStatusChange(memberId, statusId, since) {
      return change("v1/members.statusChanges.add", {
        memberId,
        statusId,
        since,
      });
    },
    updateStatusChange(memberId, changeId, statusId, since) {
      return change("v1/members.statusChanges.update", {
        memberId,
        changeId,
        statusId,
        since,
      });
    },
    removeStatusChange(memberId, changeId) {
      return change("v1/members.statusChanges.remove", { memberId, changeId });
    },
    async statuses(signal): Promise<RequestResult<readonly MemberStatus[]>> {
      const body: Body<"v1/members.statuses.list"> = {};
      const result = await rpc.call<Schemas["StatusList"]>(
        "v1/members.statuses.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.statuses }
        : result;
    },
    async saveStatus(status): Promise<SaveOutcome> {
      const body: Body<"v1/members.statuses.save"> = { ...status };
      const result = await rpc.call<Schemas["Status"]>(
        "v1/members.statuses.save",
        body,
        ONCE,
      );
      if (result.kind === "success") {
        return { kind: "done", id: result.data.id };
      }
      return result.kind === "serverError" && result.status === UNPROCESSABLE
        ? { kind: "refused" }
        : result;
    },
    reorderStatuses(ids) {
      return change("v1/members.statuses.reorder", { ids: [...ids] });
    },
    deleteStatus(id) {
      return change("v1/members.statuses.delete", { id });
    },
    async accountChoices(
      signal,
    ): Promise<RequestResult<readonly AccountChoice[]>> {
      const body: Body<"v1/members.accounts.list"> = {};
      const result = await rpc.call<Schemas["AccountChoiceList"]>(
        "v1/members.accounts.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.accounts }
        : result;
    },
    linkAccount(memberId, accountId) {
      return change("v1/members.account.set", { memberId, accountId });
    },
    async memberFields(
      memberId,
      signal,
    ): Promise<RequestResult<readonly MemberFieldGroup[]>> {
      const body: Body<"v1/members.fields.get"> = { id: memberId };
      const result = await rpc.call<Schemas["MemberFieldGroupList"]>(
        "v1/members.fields.get",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.groups }
        : result;
    },
    saveMemberFields(memberId, groupKey, values) {
      return change("v1/members.fields.save", {
        memberId,
        groupKey,
        values: Object.entries(values).map(([key, value]) => ({ key, value })),
      });
    },
  };
}
