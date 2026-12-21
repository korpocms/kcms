import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import { createRegistrationAssembly } from "../internal/assembly/registration-assembly";

/**
 * The Registration feature for the rest of the frontend: sending a
 * request from the login page, deciding on pending requests, and
 * restoring archived ones. A plain
 * object; app/composition creates it and passes it to the feature's
 * screens through RegistrationFacadeProvider.
 */
export type RegistrationFacade = {
  /** Sends a request; every visitor may. */
  submit(draft: RegistrationDraft): Promise<RegistrationSubmitResult>;
  /**
   * The open requests, oldest first, or with archived the archived ones,
   * most recently archived first; needs registration.requests.manage.
   */
  requests(archived: boolean): Promise<readonly RegistrationRequest[]>;
  /**
   * The members an account can be linked to; "not-permitted" without
   * members.view, so only a new member can be chosen.
   */
  memberChoices(): Promise<
    readonly RegistrationLinkableMember[] | "not-permitted"
  >;
  /**
   * Creates an account from the request with a new member, if memberId is
   * null, or linked to that member. Also needs access.users.create and
   * members.create or the permission to link.
   */
  create(
    id: string,
    memberId: string | null,
  ): Promise<RegistrationDecisionResult>;
  /** Puts the request aside without creating anything. */
  archive(id: string): Promise<RegistrationDecisionResult>;
  /** Opens an archived request again, so it can be decided on. */
  restore(id: string): Promise<RegistrationDecisionResult>;
};

/**
 * What a visitor sends. website is the honeypot, which people leave
 * empty.
 */
export type RegistrationDraft = {
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  /** As YYYY-MM-DD. */
  readonly birthday: string;
  readonly website: string;
};

/**
 * A request, open or archived, as the request administration shows it.
 */
export type RegistrationRequest = {
  readonly id: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  /** As YYYY-MM-DD. */
  readonly birthday: string;
  /** As an ISO 8601 time. */
  readonly submittedAt: string;
  /** As an ISO 8601 time, or null while it is open. */
  readonly archivedAt: string | null;
};

/**
 * A member an account can be linked to.
 */
export type RegistrationLinkableMember = {
  readonly id: string;
  readonly name: string;
};

/**
 * How sending a request ended: received, or refused as invalid.
 */
export type RegistrationSubmitResult = "received" | "invalid";

/**
 * How a decision ended: done, refused because an account has the
 * address, because the chosen member has an account, because the caller
 * lacks a permission, or for another reason.
 */
export type RegistrationDecisionResult =
  | "done"
  | "email-taken"
  | "member-has-account"
  | "not-permitted"
  | "refused";

/**
 * Creates the facade on the API client of the installation.
 */
export function createRegistrationFacade(rpc: RpcClient): RegistrationFacade {
  const assembly = createRegistrationAssembly(rpc);
  return {
    submit(draft) {
      return assembly.registrationService().submit(draft);
    },
    requests(archived) {
      return assembly.registrationService().requests(archived);
    },
    memberChoices() {
      return assembly.registrationService().memberChoices();
    },
    create(id, memberId) {
      return assembly.registrationService().create(id, memberId);
    },
    archive(id) {
      return assembly.registrationService().archive(id);
    },
    restore(id) {
      return assembly.registrationService().restore(id);
    },
  };
}
