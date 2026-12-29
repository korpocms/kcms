import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { LegacyRpcClient } from "../../../core/network/public-api/legacy-clients";
import {
  type CallOptions,
  RequestPriority,
} from "../../../core/network/public-api/request-options";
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
 * Business errors become a refused outcome; every other error is thrown.
 */
export function createMembersApiGateway(rpc: LegacyRpcClient): MembersGateway {
  const refusal = (error: unknown): "refused" => {
    if (error instanceof ApiProblem && error.status === UNPROCESSABLE) {
      return "refused";
    }
    throw error;
  };
  const change = async <Operation extends keyof operations>(
    operation: Operation,
    body: Body<Operation>,
    options?: CallOptions,
  ): Promise<ChangeOutcome> => {
    try {
      await rpc.call<unknown>(operation, body, options);
      return "done";
    } catch (error) {
      if (
        error instanceof ApiProblem &&
        error.status === UNPROCESSABLE &&
        error.code === ACCOUNT_NEEDS_MEMBER
      ) {
        return "account-needs-member";
      }
      return refusal(error);
    }
  };
  return {
    async searchMembers(search: MemberSearch): Promise<MemberPage> {
      const body: Body<"v1/members.search"> = search;
      const result = await rpc.call<Schemas["MemberSearchResult"]>(
        "v1/members.search",
        body,
      );
      return {
        members: result.members.map((member) => ({
          ...member,
          highlights: member.highlights.map(
            ([start = 0, end = 0]) => [start, end] as const,
          ),
          nicknameHighlights: member.nicknameHighlights.map(
            ([start = 0, end = 0]) => [start, end] as const,
          ),
        })),
        total: result.total,
      };
    },
    member(id): Promise<Member> {
      const body: Body<"v1/members.get"> = { id };
      return rpc.call<Schemas["Member"]>("v1/members.get", body);
    },
    async statusChanges(from, to): Promise<readonly MemberStatusChange[]> {
      const body: Body<"v1/members.statusChanges.list"> = { from, to };
      const feed = await rpc.call<Schemas["StatusChangeFeed"]>(
        "v1/members.statusChanges.list",
        body,
      );
      return feed.changes;
    },
    directory(): Promise<Directory> {
      const body: Body<"v1/members.directory"> = {};
      return rpc.call<Schemas["Directory"]>("v1/members.directory", body);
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
      try {
        return {
          kind: "saved",
          profile: await rpc.call<Schemas["MemberProfile"]>(
            "v1/members.profile.save",
            body,
          ),
        };
      } catch (error) {
        const reason =
          error instanceof ApiProblem && error.code !== null
            ? PROFILE_REFUSALS[error.code]
            : undefined;
        if (reason === undefined) {
          throw error;
        }
        return { kind: "refused", reason };
      }
    },
    async photo(memberId, variant): Promise<string | null> {
      const operation =
        variant === "square"
          ? "v1/members.photo.square.get"
          : "v1/members.photo.get";
      const body: Body<typeof operation> = { id: memberId };
      try {
        const photo = await rpc.call<Schemas["Photo"]>(operation, body, {
          priority: RequestPriority.Background,
        });
        return `data:${photo.mediaType};base64,${photo.data}`;
      } catch (error) {
        if (error instanceof ApiProblem && error.code === NO_PHOTO) {
          return null;
        }
        throw error;
      }
    },
    async savePhoto(memberId, base64, squareBase64): Promise<SavePhotoOutcome> {
      const body: Body<"v1/members.photo.save"> = {
        memberId,
        data: base64,
        square: squareBase64,
      };
      try {
        await rpc.call<unknown>("v1/members.photo.save", body);
        return "done";
      } catch (error) {
        if (error instanceof ApiProblem && error.code === UNSUPPORTED_IMAGE) {
          return "unsupported-image";
        }
        if (error instanceof ApiProblem && error.code === PHOTO_TOO_LARGE) {
          return "too-large";
        }
        return refusal(error);
      }
    },
    removePhoto(memberId) {
      return change("v1/members.photo.remove", { id: memberId });
    },
    async tasks(): Promise<ProfileTasks> {
      const body: Body<"v1/members.tasks.list"> = {};
      const result = await rpc.call<Schemas["MemberTaskList"]>(
        "v1/members.tasks.list",
        body,
      );
      return {
        memberId: result.memberId,
        tasks: result.tasks.map((task): ProfileTask => {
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
      };
    },
    confirmAddress(memberId, index) {
      return change("v1/members.address.confirm", { id: memberId, index });
    },
    confirmEmail(memberId) {
      return change("v1/members.email.confirm", { id: memberId });
    },
    async profile(id): Promise<ProfileOutcome> {
      const body: Body<"v1/members.profile.get"> = { id };
      try {
        return {
          kind: "found",
          profile: await rpc.call<Schemas["MemberProfile"]>(
            "v1/members.profile.get",
            body,
          ),
        };
      } catch (error) {
        if (error instanceof ApiProblem && error.code === NO_OWN_MEMBER) {
          return { kind: "no-own-member" };
        }
        if (error instanceof ApiProblem && error.code === UNKNOWN_MEMBER) {
          return { kind: "not-found" };
        }
        throw error;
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
    async statuses(): Promise<readonly MemberStatus[]> {
      const body: Body<"v1/members.statuses.list"> = {};
      return (
        await rpc.call<Schemas["StatusList"]>("v1/members.statuses.list", body)
      ).statuses;
    },
    async saveStatus(status): Promise<SaveOutcome> {
      const body: Body<"v1/members.statuses.save"> = { ...status };
      try {
        const saved = await rpc.call<Schemas["Status"]>(
          "v1/members.statuses.save",
          body,
          ONCE,
        );
        return { outcome: "done", id: saved.id };
      } catch (error) {
        return { outcome: refusal(error) };
      }
    },
    reorderStatuses(ids) {
      return change("v1/members.statuses.reorder", { ids: [...ids] });
    },
    deleteStatus(id) {
      return change("v1/members.statuses.delete", { id });
    },
    async accountChoices(): Promise<readonly AccountChoice[]> {
      const body: Body<"v1/members.accounts.list"> = {};
      return (
        await rpc.call<Schemas["AccountChoiceList"]>(
          "v1/members.accounts.list",
          body,
        )
      ).accounts;
    },
    linkAccount(memberId, accountId) {
      return change("v1/members.account.set", { memberId, accountId });
    },
    async memberFields(memberId): Promise<readonly MemberFieldGroup[]> {
      const body: Body<"v1/members.fields.get"> = { id: memberId };
      return (
        await rpc.call<Schemas["MemberFieldGroupList"]>(
          "v1/members.fields.get",
          body,
        )
      ).groups;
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
