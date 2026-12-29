import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  ContactsRefusal,
  ContactsSaveOutcome,
} from "../domain/model/contacts";
import type { NotfallkontakteGateway } from "../domain/ports/notfallkontakte-gateway";
import type { components, operations } from "./notfallkontakte-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const FORBIDDEN = 403;

/** The refusals by NotfallkontakteErrorCode (ADR 032). */
const REFUSALS: Readonly<Partial<Record<number, ContactsRefusal>>> = {
  1: "nameMissing",
  2: "tooLong",
  3: "emailMalformed",
  4: "unknownContact",
  5: "unknownMember",
  6: "tooManyContacts",
};

/**
 * The NotfallkontakteGateway on the Notfallkontakte operations of the
 * API. A refused permission hides the section; refused contacts become
 * their outcome; every other failure is passed on.
 */
export function createNotfallkontakteApiGateway(
  rpc: RpcClient,
): NotfallkontakteGateway {
  return {
    async profile(memberId, signal) {
      const body: Body<"v1/notfallkontakte.profile.get"> = { memberId };
      const result = await rpc.call<Schemas["NotfallkontakteProfile"]>(
        "v1/notfallkontakte.profile.get",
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
    async saveContacts(memberId, contacts): Promise<ContactsSaveOutcome> {
      const body: Body<"v1/notfallkontakte.contacts.save"> = {
        memberId,
        contacts,
      };
      const result = await rpc.call<Schemas["NotfallkontakteProfile"]>(
        "v1/notfallkontakte.contacts.save",
        body,
      );
      if (result.kind === "success") {
        return { kind: "saved", profile: result.data };
      }
      const refusal =
        result.kind === "serverError" ? REFUSALS[result.code ?? 0] : undefined;
      return refusal === undefined ? result : { kind: refusal };
    },
  };
}
