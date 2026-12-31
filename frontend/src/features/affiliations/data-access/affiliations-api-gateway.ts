import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  AffiliationRemoveOutcome,
  AffiliationSaveOutcome,
} from "../domain/model/affiliations";
import type { AffiliationsGateway } from "../domain/ports/affiliations-gateway";
import type { components, operations } from "./affiliations-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const FORBIDDEN = 403;
const UNKNOWN_MEMBER = 1;
const UNKNOWN_ORGANIZATION = 2;
const ALREADY_AFFILIATED = 3;
const UNKNOWN_AFFILIATION = 4;
const STEP_AFTER_END = 5;

/**
 * The AffiliationsGateway on the Affiliations operations of the API. A
 * refused permission hides the section; a refused affiliation becomes
 * its outcome; every other failure is passed on.
 */
export function createAffiliationsApiGateway(
  rpc: RpcClient,
): AffiliationsGateway {
  return {
    async profile(memberId, signal) {
      const body: Body<"v1/affiliations.profile.get"> = { memberId };
      const result = await rpc.call<Schemas["AffiliationsProfile"]>(
        "v1/affiliations.profile.get",
        body,
        { signal },
      );
      if (result.kind === "success") {
        return {
          kind: "success",
          data: { kind: "visible", profile: result.data },
        };
      }
      if (result.kind === "serverError" && result.status === FORBIDDEN) {
        return { kind: "success", data: { kind: "hidden" } };
      }
      return result;
    },
    async save(memberId, id, input): Promise<AffiliationSaveOutcome> {
      const body: Body<"v1/affiliations.save"> = {
        id,
        memberId,
        organizationId: input.organizationId,
        endedIn: input.endedIn,
        steps: input.steps.map(({ semester, title, note }) => ({
          semester,
          title,
          note,
        })),
      };
      const result = await rpc.call<Schemas["AffiliationsProfile"]>(
        "v1/affiliations.save",
        body,
      );
      if (result.kind === "success") {
        return { kind: "saved", profile: result.data };
      }
      if (result.kind === "serverError") {
        switch (result.code) {
          case UNKNOWN_MEMBER:
            return { kind: "unknown-member" };
          case UNKNOWN_ORGANIZATION:
            return { kind: "unknown-organization" };
          case ALREADY_AFFILIATED:
            return { kind: "already-affiliated" };
          case UNKNOWN_AFFILIATION:
            return { kind: "unknown-affiliation" };
          case STEP_AFTER_END:
            return { kind: "step-after-end" };
        }
      }
      return result;
    },
    async remove(memberId, id): Promise<AffiliationRemoveOutcome> {
      const body: Body<"v1/affiliations.remove"> = { memberId, id };
      const result = await rpc.call<Schemas["AffiliationsProfile"]>(
        "v1/affiliations.remove",
        body,
      );
      if (result.kind === "success") {
        return { kind: "removed", profile: result.data };
      }
      if (result.kind === "serverError") {
        switch (result.code) {
          case UNKNOWN_MEMBER:
            return { kind: "unknown-member" };
          case UNKNOWN_AFFILIATION:
            return { kind: "unknown-affiliation" };
        }
      }
      return result;
    },
    async choices(signal) {
      const body: Body<"v1/affiliations.choices"> = {};
      const result = await rpc.call<Schemas["AffiliationsChoices"]>(
        "v1/affiliations.choices",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.organizations }
        : result;
    },
    async membersOf(organizationId, signal) {
      const body: Body<"v1/affiliations.organization.members"> = {
        organizationId,
      };
      const result = await rpc.call<Schemas["AffiliationsOrganizationMembers"]>(
        "v1/affiliations.organization.members",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.members }
        : result;
    },
  };
}
