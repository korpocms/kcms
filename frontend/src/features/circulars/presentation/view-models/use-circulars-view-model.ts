import { useMutation, useQuery } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { useState } from "react";
import type {
  CircularComposition,
  CircularDraft,
  CircularMember,
  CircularsFacade,
  CircularSendOutcome,
} from "../../domain/public-api/circulars-facade";
import type {
  AttachmentNotice,
  CircularForm,
  CircularsState,
  MissingParts,
  SendFailure,
  SendResult,
} from "../views/circulars-view";

const COMPOSE_QUERY_KEY = ["circulars", "compose"] as const;

type Attachment = { readonly key: string; readonly file: File };

/**
 * After a failed batch: who the Rundbrief reached and skipped so far, and
 * the members it has still to reach.
 */
type Remaining = {
  readonly reachedCount: number;
  readonly skipped: readonly CircularMember[];
  readonly members: readonly CircularMember[];
};

type Target = "statuses" | "rest";

/** The last result, with what is left to send after a failed batch. */
type LastResult =
  | Exclude<SendResult, { kind: "partial" }>
  | {
      readonly kind: "partial";
      readonly failure: SendFailure;
      readonly remaining: Remaining;
    };

/**
 * The state and actions of the page "Rundbrief" (PRD 010): writing,
 * choosing statuses, attaching files with the checks of the page,
 * confirming, sending, and sending the rest after a failed batch.
 * Leaving the page with an unsent Rundbrief asks first: a navigation of
 * the router through a dialog, closing or reloading the page through the
 * browser's own warning.
 */
export function useCircularsViewModel(facade: CircularsFacade) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const [attachments, setAttachments] = useState<readonly Attachment[]>([]);
  const [attachmentNotice, setAttachmentNotice] = useState<AttachmentNotice>({
    kind: "none",
  });
  const [confirming, setConfirming] = useState<Target | null>(null);
  const [result, setResult] = useState<LastResult>({ kind: "none" });

  const composition = useQuery({
    queryKey: COMPOSE_QUERY_KEY,
    queryFn: () => facade.compose(),
  });

  const send = useMutation({
    mutationFn: (draft: { target: Target; draft: CircularDraft }) =>
      facade.send(draft.draft),
    onSuccess: (outcome, { target }) => settle(outcome, target),
    onError: () => setResult({ kind: "failed" }),
    onSettled: () => setConfirming(null),
  });

  const settle = (outcome: CircularSendOutcome, target: Target): void => {
    if (outcome.kind === "refused") {
      setResult({ kind: "refused", reason: outcome.reason });
      return;
    }
    const before =
      target === "rest" && result.kind === "partial" ? result.remaining : null;
    const reachedCount = (before?.reachedCount ?? 0) + outcome.reachedCount;
    const skipped = [...(before?.skipped ?? []), ...outcome.skipped];
    if (outcome.failure === null) {
      setResult({
        kind: "sent",
        reachedCount,
        skipped: skipped.map((member) => member.name),
      });
      setSubject("");
      setBody("");
      setChosen([]);
      setAttachments([]);
      setAttachmentNotice({ kind: "none" });
      return;
    }
    setResult({
      kind: "partial",
      failure: outcome.failure,
      remaining: { reachedCount, skipped, members: outcome.notReached },
    });
  };

  const isDirty = subject !== "" || body !== "" || attachments.length > 0;
  const blocker = useBlocker({
    shouldBlockFn: () => isDirty,
    enableBeforeUnload: isDirty,
    withResolver: true,
  });

  const state: CircularsState = {
    content: composition.isPending
      ? { kind: "loading" }
      : composition.isError
        ? { kind: "failed" }
        : { kind: "loaded", form: form(composition.data) },
    leave:
      blocker.status === "blocked"
        ? {
            kind: "asking",
            reason: result.kind === "partial" ? "partial" : "draft",
          }
        : { kind: "none" },
  };

  function form(composition: CircularComposition): CircularForm {
    const chosenStatuses = composition.statuses.filter((status) =>
      chosen.includes(status.id),
    );
    const peopleCount = chosenStatuses.reduce(
      (sum, status) => sum + status.memberCount,
      0,
    );
    const parts = [
      ...(chosen.length === 0 ? (["recipients"] as const) : []),
      ...(subject.trim() === "" ? (["subject"] as const) : []),
      ...(body.trim() === "" ? (["body"] as const) : []),
    ];
    const missing: MissingParts =
      parts.length === 0 ? { kind: "none" } : { kind: "some", parts };
    const isSending = send.isPending;
    const isBlocked =
      !composition.mailConfigured || composition.replyAddress === null;
    const confirmState = isSending ? "pending" : "enabled";
    return {
      mail: composition.mailConfigured ? "configured" : "unconfigured",
      reply:
        composition.replyAddress === null
          ? { kind: "missing" }
          : { kind: "address", address: composition.replyAddress },
      authorName: composition.authorName,
      statuses: composition.statuses,
      chosen,
      peopleCount,
      subject,
      body,
      attachments: attachments.map((attachment) => ({
        key: attachment.key,
        name: attachment.file.name,
        size: attachment.file.size,
      })),
      maxFiles: composition.maxFiles,
      maxTotalBytes: composition.maxTotalBytes,
      attachmentNotice,
      editing:
        isSending || !composition.mailConfigured ? "disabled" : "enabled",
      missing,
      send: isSending
        ? "pending"
        : isBlocked || missing.kind === "some"
          ? "disabled"
          : "enabled",
      result:
        result.kind === "partial"
          ? {
              kind: "partial",
              reachedCount: result.remaining.reachedCount,
              notReached: result.remaining.members.map((member) => member.name),
              failure: result.failure,
              retry: isSending ? "pending" : isBlocked ? "disabled" : "enabled",
            }
          : result,
      confirmation:
        confirming === "statuses"
          ? {
              kind: "statuses",
              count: peopleCount,
              statusNames: chosenStatuses.map((status) => status.name),
              state: confirmState,
            }
          : confirming === "rest" && result.kind === "partial"
            ? {
                kind: "rest",
                count: result.remaining.members.length,
                state: confirmState,
              }
            : { kind: "closed" },
    };
  }

  const limits =
    composition.data === undefined
      ? null
      : {
          maxFiles: composition.data.maxFiles,
          maxTotalBytes: composition.data.maxTotalBytes,
        };

  return {
    state,
    onSubjectChange: setSubject,
    onBodyChange: setBody,
    onStatusesChange: (ids: string[]) => setChosen(ids),
    onFiles: (files: readonly File[]) => {
      if (limits === null) {
        return;
      }
      const check = facade.checkAttachments(
        attachments.map((attachment) => attachment.file),
        files,
        limits,
      );
      setAttachments([
        ...attachments,
        ...check.accepted.map((file) => ({
          key: crypto.randomUUID(),
          file,
        })),
      ]);
      setAttachmentNotice(check.issue ?? { kind: "none" });
    },
    onRemoveFile: (key: string) => {
      setAttachments(
        attachments.filter((attachment) => attachment.key !== key),
      );
      setAttachmentNotice({ kind: "none" });
    },
    onSend: () => setConfirming("statuses"),
    onRetry: () => setConfirming("rest"),
    onConfirm: () => {
      if (send.isPending || confirming === null) {
        return;
      }
      const recipients: CircularDraft["recipients"] =
        confirming === "rest" && result.kind === "partial"
          ? {
              kind: "members",
              memberIds: result.remaining.members.map(
                (member) => member.memberId,
              ),
            }
          : { kind: "statuses", statusIds: chosen };
      send.mutate({
        target: confirming,
        draft: {
          subject,
          body,
          recipients,
          files: attachments.map((attachment) => attachment.file),
        },
      });
    },
    onCancel: () => {
      if (!send.isPending) {
        setConfirming(null);
      }
    },
    onStay: () => blocker.reset?.(),
    onLeave: () => blocker.proceed?.(),
  };
}
