import { useBlocker } from "@tanstack/react-router";
import { useState } from "react";
import { defineRead, latestData } from "../../../../core/query/public-api/read";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  CircularComposition,
  CircularDraft,
  CircularMember,
  CircularRecipients,
  CircularsFacade,
  CircularSendOutcome,
} from "../../domain/public-api/circulars-facade";
import type {
  AttachmentNotice,
  CircularForm,
  CircularsState,
  MissingParts,
  RecipientsField,
  SendConfirmation,
  SendFailure,
  SendResult,
} from "../views/circulars-view";
import {
  type ChosenRecipients,
  chosenRecipients,
  NO_RECIPIENTS,
  type RecipientChoice,
} from "./recipient-choice";

const COMPOSITION_KEY = ["circulars", "compose"] as const;

const compositionRead = (facade: CircularsFacade) =>
  defineRead({
    key: COMPOSITION_KEY,
    run: (signal) => facade.compose(signal),
  });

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

type Target = "chosen" | "rest";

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
 * choosing statuses or a Verteiler, attaching files with the checks of
 * the page, confirming, sending, and sending the rest after a failed
 * batch. Leaving the page with an unsent Rundbrief asks first: a
 * navigation of the router through a dialog, closing or reloading the
 * page through the browser's own warning.
 */
export function useCircularsViewModel(facade: CircularsFacade) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [choice, setChoice] = useState<RecipientChoice>(NO_RECIPIENTS);
  const [attachments, setAttachments] = useState<readonly Attachment[]>([]);
  const [attachmentNotice, setAttachmentNotice] = useState<AttachmentNotice>({
    kind: "none",
  });
  const [confirming, setConfirming] = useState<Target | null>(null);
  const [result, setResult] = useState<LastResult>({ kind: "none" });

  const cache = useReadCache();
  const composition = useRead(compositionRead(facade));

  const send = useChange({
    run: (input: { target: Target; draft: CircularDraft }) =>
      facade.send(input.draft),
    onOutcome: (outcome, { target }) => {
      setResult(resultOf(outcome, target));
      if (outcome.kind === "sent" && outcome.failure === null) {
        setSubject("");
        setBody("");
        setChoice(NO_RECIPIENTS);
        setAttachments([]);
        setAttachmentNotice({ kind: "none" });
      }
      setConfirming(null);
      if (outcome.kind === "refused" && outcome.reason === "unknown-list") {
        // What is written stays; the page offers the Verteiler there are now.
        setChoice((current) => ({ ...current, listId: null }));
        return cache.invalidate(COMPOSITION_KEY);
      }
    },
  });

  const resultOf = (
    outcome: ReportedOutcome<CircularSendOutcome>,
    target: Target,
  ): LastResult => {
    switch (outcome.kind) {
      case "sent":
        return sentResult(outcome, target);
      case "refused":
      case "outcomeUnknown":
        return outcome;
      case "serverError":
        return { kind: "failed" };
    }
  };

  const sentResult = (
    outcome: Extract<CircularSendOutcome, { kind: "sent" }>,
    target: Target,
  ): LastResult => {
    const before =
      target === "rest" && result.kind === "partial" ? result.remaining : null;
    const reachedCount = (before?.reachedCount ?? 0) + outcome.reachedCount;
    const skipped = [...(before?.skipped ?? []), ...outcome.skipped];
    if (outcome.failure === null) {
      return {
        kind: "sent",
        reachedCount,
        skipped: skipped.map((member) => member.name),
      };
    }
    return {
      kind: "partial",
      failure: outcome.failure,
      remaining: { reachedCount, skipped, members: outcome.notReached },
    };
  };

  const isDirty = subject !== "" || body !== "" || attachments.length > 0;
  const blocker = useBlocker({
    shouldBlockFn: () => isDirty,
    enableBeforeUnload: isDirty,
    withResolver: true,
  });

  const state: CircularsState = {
    content: content(),
    leave:
      blocker.status === "blocked"
        ? {
            kind: "asking",
            reason: result.kind === "partial" ? "partial" : "draft",
          }
        : { kind: "none" },
  };

  function content(): CircularsState["content"] {
    switch (composition.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        // A failed refresh must not hide what is written.
        return composition.previous === undefined
          ? { kind: "failed" }
          : { kind: "loaded", form: form(composition.previous) };
      case "loaded":
        return { kind: "loaded", form: form(composition.data) };
    }
  }

  function form(composition: CircularComposition): CircularForm {
    const chosen = chosenRecipients(choice, composition);
    const parts = [
      ...(chosen.kind === "none" ? (["recipients"] as const) : []),
      ...(subject.trim() === "" ? (["subject"] as const) : []),
      ...(body.trim() === "" ? (["body"] as const) : []),
    ];
    const missing: MissingParts =
      parts.length === 0 ? { kind: "none" } : { kind: "some", parts };
    const isSending = send.isRunning;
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
      recipients: recipientsOf(choice, composition),
      peopleCount: chosen.kind === "none" ? 0 : chosen.count,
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
      confirmation: confirmation(chosen, confirmState),
    };
  }

  function confirmation(
    chosen: ChosenRecipients,
    state: CircularForm["send"],
  ): SendConfirmation {
    switch (confirming) {
      case null:
        return { kind: "closed" };
      case "rest":
        return result.kind === "partial"
          ? { kind: "rest", count: result.remaining.members.length, state }
          : { kind: "closed" };
      case "chosen":
        switch (chosen.kind) {
          case "none":
            return { kind: "closed" };
          case "statuses":
            return {
              kind: "statuses",
              count: chosen.count,
              statusNames: chosen.statusNames,
              state,
            };
          case "list":
            return {
              kind: "list",
              count: chosen.count,
              listName: chosen.listName,
              state,
            };
        }
    }
  }

  const latest = latestData(composition);

  /** Who the confirmed sending goes to, or null without anyone. */
  const confirmedRecipients = (): CircularRecipients | null => {
    if (confirming === "rest") {
      return result.kind === "partial"
        ? {
            kind: "members",
            memberIds: result.remaining.members.map(
              (member) => member.memberId,
            ),
          }
        : null;
    }
    if (latest === undefined) {
      return null;
    }
    const chosen = chosenRecipients(choice, latest);
    return chosen.kind === "none" ? null : chosen.recipients;
  };

  return {
    state,
    onSubjectChange: setSubject,
    onBodyChange: setBody,
    onModeChange: (mode: RecipientChoice["mode"]) =>
      setChoice({ ...choice, mode }),
    onStatusesChange: (statusIds: string[]) =>
      setChoice({ ...choice, statusIds }),
    onListChange: (listId: string) => setChoice({ ...choice, listId }),
    onFiles: (files: readonly File[]) => {
      if (latest === undefined) {
        return;
      }
      const check = facade.checkAttachments(
        attachments.map((attachment) => attachment.file),
        files,
        latest,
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
    onSend: () => setConfirming("chosen"),
    onRetry: () => setConfirming("rest"),
    onConfirm: () => {
      if (send.isRunning || confirming === null) {
        return;
      }
      const recipients = confirmedRecipients();
      if (recipients === null) {
        setConfirming(null);
        return;
      }
      send.start({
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
      if (!send.isRunning) {
        setConfirming(null);
      }
    },
    onStay: () => blocker.reset?.(),
    onLeave: () => blocker.proceed?.(),
  };
}

function recipientsOf(
  choice: RecipientChoice,
  composition: CircularComposition,
): RecipientsField {
  switch (choice.mode) {
    case "statuses":
      return {
        mode: "statuses",
        statuses: composition.statuses,
        chosen: choice.statusIds,
      };
    case "list":
      return composition.lists.length === 0
        ? { mode: "noLists" }
        : {
            mode: "list",
            lists: composition.lists,
            chosen: choice.listId,
            chosenDescription:
              composition.lists.find((list) => list.id === choice.listId)
                ?.description ?? undefined,
          };
  }
}
