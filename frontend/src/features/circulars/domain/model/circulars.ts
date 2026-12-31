import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * A member status recipients can be chosen by, with the number of its
 * current members, with an address or not.
 */
export type CircularStatus = {
  readonly id: string;
  readonly name: string;
  readonly memberCount: number;
};

/**
 * A Verteiler a Rundbrief can go to, with the number of its current
 * members, with an address or not (PRD 014).
 */
export type CircularList = {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly memberCount: number;
};

/**
 * What writing a Rundbrief needs: the statuses in their order, every
 * Verteiler by name, how the mail will appear, whether mail sending is
 * set up, and the limits of the attachments (PRD 010).
 */
export type CircularComposition = {
  readonly statuses: readonly CircularStatus[];
  readonly lists: readonly CircularList[];
  /** The writer's name, as the mail shows it before "via". */
  readonly authorName: string;
  /** Where replies go, or null while the writer has no usable address. */
  readonly replyAddress: string | null;
  readonly mailConfigured: boolean;
  readonly maxFiles: number;
  readonly maxTotalBytes: number;
};

/**
 * Who a Rundbrief goes to: the current members of statuses, those on a
 * Verteiler, or, to send the rest after a failed batch, chosen members.
 */
export type CircularRecipients =
  | { readonly kind: "statuses"; readonly statusIds: readonly string[] }
  | { readonly kind: "list"; readonly listId: string }
  | { readonly kind: "members"; readonly memberIds: readonly string[] };

/**
 * A Rundbrief as written.
 */
export type CircularDraft = {
  readonly subject: string;
  readonly body: string;
  readonly recipients: CircularRecipients;
  readonly files: readonly File[];
};

/**
 * A member named in a result, never with an address.
 */
export type CircularMember = {
  readonly memberId: string;
  readonly name: string;
};

/**
 * Why the mail server did not take a batch: the step of delivering that
 * failed and its reply code, if it sent one.
 */
export type CircularFailure = {
  readonly step:
    | "connect"
    | "authenticate"
    | "sender"
    | "recipient"
    | "message"
    | "other";
  readonly smtpCode: number | null;
};

/**
 * Why the server refused to send a Rundbrief at all.
 */
export type CircularRefusal =
  | "draft-invalid"
  | "mail-not-configured"
  | "no-recipients"
  | "too-many-files"
  | "files-too-large"
  | "file-refused"
  | "sender-address-missing"
  | "unknown-list"
  | "too-large";

/**
 * What sending did: who it reached, who was skipped for lack of an
 * address, and, after a failed batch, who did not get it and why; why
 * nothing was sent; or that no answer came, so it may have been sent.
 */
export type CircularSendOutcome =
  | {
      readonly kind: "sent";
      readonly reachedCount: number;
      readonly skipped: readonly CircularMember[];
      readonly notReached: readonly CircularMember[];
      readonly failure: CircularFailure | null;
    }
  | { readonly kind: "refused"; readonly reason: CircularRefusal }
  | { readonly kind: "outcomeUnknown" }
  | Exclude<
      RequestFailure,
      | { readonly kind: "timeout" }
      | { readonly kind: "unreachable" }
      | { readonly kind: "invalidResponse" }
    >;

/**
 * Why a file was not attached: one more would exceed the number or the
 * total size, or it is an executable or a script.
 */
export type AttachmentIssue =
  | { readonly kind: "too-many" }
  | { readonly kind: "too-large" }
  | { readonly kind: "refused"; readonly name: string };

/**
 * The files of an addition that were attached, and why the first one
 * that was not was refused, if any.
 */
export type AttachmentCheck = {
  readonly accepted: readonly File[];
  readonly issue: AttachmentIssue | null;
};
