import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../../core/result/public-api/request-result";
import { createBierfamilieAssembly } from "../internal/assembly/bierfamilie-assembly";

/**
 * A Leibbursch or a Leibfux: the member, the display name, and the day of
 * the form YYYY-MM-DD the link began.
 */
export type RelativeView = {
  readonly memberId: string;
  readonly name: string;
  readonly since: string;
};

/**
 * The Bierfamilie section of a member's profile: the Leibbursch, null
 * without one, the Leibfüchse, oldest link first, and whether the caller
 * may change the Leibbursch.
 */
export type BierfamilieProfileView = {
  readonly leibbursch: RelativeView | null;
  readonly leibfuechse: readonly RelativeView[];
  readonly canEditLeibbursch: boolean;
};

/**
 * The section, or that the caller may not see it.
 */
export type BierfamilieProfileResult =
  | { readonly kind: "visible"; readonly profile: BierfamilieProfileView }
  | { readonly kind: "hidden" };

/**
 * How saving a Leibbursch ended: saved, refused because the Leibbursch is
 * not a member, is the member, or the day is missing, or a failed request.
 */
export type LeibburschSaveResult =
  | { readonly kind: "saved"; readonly profile: BierfamilieProfileView }
  | { readonly kind: "unknown-member" }
  | { readonly kind: "self-as-leibbursch" }
  | { readonly kind: "missing-since" }
  | RequestFailure;

/**
 * A member that can be chosen as Leibbursch.
 */
export type LeibburschChoiceView = {
  readonly memberId: string;
  readonly name: string;
};

/**
 * A member became the Leibfux of a Leibbursch on a day of the form
 * YYYY-MM-DD.
 */
export type LeibLinkView = {
  readonly leibfuxId: string;
  readonly leibfuxName: string;
  readonly leibburschId: string;
  readonly leibburschName: string;
  readonly since: string;
};

/**
 * Something the caller's own Bierfamilie lacks: no Leibbursch is
 * recorded. Only callers who may set their own Leibbursch get it.
 */
export type BierfamilieTaskView = { readonly kind: "leibbursch-missing" };

/**
 * The Bierfamilie feature for the rest of the frontend: the section and
 * the Werdegang entries of the profile page (ADR 036). A plain object;
 * app/composition creates it and passes it on through
 * BierfamilieFacadeProvider. signal cancels what is read.
 */
export type BierfamilieFacade = {
  profile(
    memberId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<BierfamilieProfileResult>>;
  /** Links the member to the Leibbursch since the day; null removes the link. */
  setLeibbursch(
    memberId: string,
    leibburschId: string | null,
    since: string | null,
  ): Promise<LeibburschSaveResult>;
  choices(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly LeibburschChoiceView[]>>;
  /**
   * The links that began from from to before to, each YYYY-MM-DD,
   * oldest first; none if the caller may not see Bierfamilien.
   */
  links(
    from: string,
    to: string,
    signal: AbortSignal,
  ): Promise<RequestResult<readonly LeibLinkView[]>>;
  /** The open tasks of the caller's own Bierfamilie. */
  tasks(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly BierfamilieTaskView[]>>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createBierfamilieFacade(rpc: RpcClient): BierfamilieFacade {
  const assembly = createBierfamilieAssembly(rpc);
  return {
    profile: (memberId, signal) => assembly.gateway().profile(memberId, signal),
    setLeibbursch: (memberId, leibburschId, since) =>
      assembly.gateway().setLeibbursch(memberId, leibburschId, since),
    choices: (signal) => assembly.gateway().choices(signal),
    links: (from, to, signal) => assembly.gateway().links(from, to, signal),
    tasks: (signal) => assembly.gateway().tasks(signal),
  };
}
