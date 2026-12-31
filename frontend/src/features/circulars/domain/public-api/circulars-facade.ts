import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { checkAttachments } from "../internal/attachment-rules";
import { createCircularsAssembly } from "../internal/assembly/circulars-assembly";
import type {
  AttachmentCheck,
  AttachmentIssue,
  CircularComposition,
  CircularDraft,
  CircularFailure,
  CircularList,
  CircularMember,
  CircularRecipients,
  CircularRefusal,
  CircularSendOutcome,
  CircularStatus,
} from "../model/circulars";

export type {
  AttachmentCheck,
  AttachmentIssue,
  CircularComposition,
  CircularDraft,
  CircularFailure,
  CircularList,
  CircularMember,
  CircularRecipients,
  CircularRefusal,
  CircularSendOutcome,
  CircularStatus,
};

/**
 * The Circulars feature for the rest of the frontend: writing a
 * Rundbrief to the members of chosen statuses or to a Verteiler and
 * sending the rest after a failed batch (PRD 010). A plain object; app/composition creates it
 * and passes it to the feature's screen through CircularsFacadeProvider.
 * Every method needs circulars.send.
 */
export type CircularsFacade = {
  /** What writing a Rundbrief needs, until signal cancels it. */
  compose(signal: AbortSignal): Promise<RequestResult<CircularComposition>>;
  send(draft: CircularDraft): Promise<CircularSendOutcome>;
  /** Checks added files against the attached ones and the limits. */
  checkAttachments(
    attached: readonly File[],
    added: readonly File[],
    limits: { readonly maxFiles: number; readonly maxTotalBytes: number },
  ): AttachmentCheck;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createCircularsFacade(rpc: RpcClient): CircularsFacade {
  const assembly = createCircularsAssembly(rpc);
  return {
    compose: (signal) => assembly.gateway().compose(signal),
    send: (draft) =>
      assembly.gateway().send({ ...draft, subject: draft.subject.trim() }),
    checkAttachments,
  };
}
