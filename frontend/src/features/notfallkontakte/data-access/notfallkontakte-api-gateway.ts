import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { LegacyRpcClient } from "../../../core/network/public-api/legacy-clients";
import type {
  ContactsProfileOutcome,
  ContactsSaveOutcome,
} from "../domain/model/contacts";
import type { NotfallkontakteGateway } from "../domain/ports/notfallkontakte-gateway";
import type { components, operations } from "./notfallkontakte-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const FORBIDDEN = 403;

const REFUSALS = {
  1: "nameMissing",
  2: "tooLong",
  3: "emailMalformed",
  4: "unknownContact",
  5: "unknownMember",
  6: "tooManyContacts",
} as const;

/**
 * The NotfallkontakteGateway on the Notfallkontakte operations of the
 * API. A refused permission hides the section; refused contacts become
 * their outcome; every other error is thrown.
 */
export function createNotfallkontakteApiGateway(
  rpc: LegacyRpcClient,
): NotfallkontakteGateway {
  return {
    async profile(memberId): Promise<ContactsProfileOutcome> {
      const body: Body<"v1/notfallkontakte.profile.get"> = { memberId };
      try {
        return {
          kind: "visible",
          profile: await rpc.call<Schemas["NotfallkontakteProfile"]>(
            "v1/notfallkontakte.profile.get",
            body,
          ),
        };
      } catch (error) {
        if (error instanceof ApiProblem && error.status === FORBIDDEN) {
          return { kind: "hidden" };
        }
        throw error;
      }
    },
    async saveContacts(memberId, contacts): Promise<ContactsSaveOutcome> {
      const body: Body<"v1/notfallkontakte.contacts.save"> = {
        memberId,
        contacts,
      };
      try {
        return {
          kind: "saved",
          profile: await rpc.call<Schemas["NotfallkontakteProfile"]>(
            "v1/notfallkontakte.contacts.save",
            body,
          ),
        };
      } catch (error) {
        const refusal =
          error instanceof ApiProblem && error.code !== undefined
            ? REFUSALS[error.code as keyof typeof REFUSALS]
            : undefined;
        if (refusal !== undefined) {
          return { kind: refusal };
        }
        throw error;
      }
    },
  };
}
