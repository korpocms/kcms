import { useState } from "react";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import type { ReadState } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  ChargierenDateEntry,
  ChargierenFacade,
  ChoicesEntry,
  DateParticipationOutcome,
} from "../../domain/public-api/chargieren-facade";
import type {
  AddDialog,
  Participation,
  ParticipationNotice,
} from "../views/participants-view";
import { CHARGIEREN_KEY, choicesRead, dateRead } from "./chargieren-queries";
import {
  addable,
  type MemberHref,
  memberChoices,
  participantItems,
  signUpOffer,
} from "./participation";

type Input =
  | { readonly kind: "sign-up" | "sign-off"; readonly id: string }
  | {
      readonly kind: "add";
      readonly id: string;
      readonly memberIds: readonly string[];
    }
  | { readonly kind: "remove"; readonly id: string; readonly memberId: string };

/** Everything but the date itself, which belongs to the date with the ID. */
type Local = {
  readonly dateId: string;
  readonly notice: ParticipationNotice;
  readonly dialog: null | {
    readonly query: string;
    readonly chosen: readonly string[];
    readonly notice: ParticipationNotice;
  };
};

/**
 * Who takes part in the date, with the changes the user may make, for its
 * page or a side panel; null while it is not known. Another date starts
 * without the dialog and notice of the one before. memberHref leads to
 * the page of a member.
 */
export function useParticipation(
  facade: ChargierenFacade,
  date: ChargierenDateEntry | null,
  memberHref: MemberHref,
): Participation {
  const dateId = date?.id ?? "";
  const [stored, setStored] = useState<Local>(initial(dateId));
  const [running, setRunning] = useState<Input | null>(null);
  const local = stored.dateId === dateId ? stored : initial(dateId);
  const cache = useReadCache();
  const { dialog } = local;
  const choices = useRead(dialog === null ? null : choicesRead(facade));

  const change = useChange<DateParticipationOutcome, Input>({
    run: (input) => run(facade, input),
    onOutcome: (outcome) => {
      if (outcome.kind === "changed") {
        cache.set(dateRead(facade, outcome.date.slug), outcome.date);
      }
      if (outcome.kind === "unknown-member") {
        void cache.invalidate(choicesRead(facade).key);
      }
    },
    // Also after a failure: it may have been done, or the date changed.
    onSettled: () => cache.invalidate(CHARGIEREN_KEY),
  });
  const start = (input: Input): void => {
    if (change.isRunning) {
      return;
    }
    setRunning(input);
    setStored({
      ...local,
      notice: "none",
      dialog: dialog === null ? null : { ...dialog, notice: "none" },
    });
    change.start(input, (outcome) => {
      const notice = noticeOf(outcome);
      // The dialog cannot help with a cancelled date; the page says why.
      const isDone = notice === "none" || notice === "date-cancelled";
      setStored((last) => {
        if (last.dateId !== input.id) {
          return last;
        }
        return input.kind === "add" && !isDone && last.dialog !== null
          ? { ...last, dialog: { ...last.dialog, notice } }
          : { ...last, notice, dialog: null };
      });
    });
  };
  const updateDialog = (
    changes: Partial<NonNullable<Local["dialog"]>>,
  ): void => {
    if (dialog !== null) {
      setStored({ ...local, dialog: { ...dialog, ...changes } });
    }
  };

  const chosen =
    date === null || dialog === null || choices.kind !== "loaded"
      ? []
      : addable(dialog.chosen, choices.data.members, date);
  const dialogState = (current: ChargierenDateEntry): AddDialog => {
    if (dialog === null) {
      return { kind: "closed" };
    }
    return {
      kind: "open",
      dateTitle: [current.name, current.host?.name ?? ""]
        .filter((part) => part !== "")
        .join(" · "),
      query: dialog.query,
      choices: shownChoices(choices, current, dialog.query),
      chosen,
      notice: dialog.notice,
      submitState: change.isRunning
        ? "pending"
        : chosen.length === 0
          ? "disabled"
          : "enabled",
    };
  };
  const busy = (isThis: (input: Input) => boolean) => {
    if (!change.isRunning) {
      return "enabled" as const;
    }
    return running !== null && isThis(running)
      ? ("pending" as const)
      : ("disabled" as const);
  };

  return {
    state:
      date === null
        ? { kind: "none" }
        : {
            kind: "shown",
            offer: signUpOffer(date),
            offerState: busy(
              ({ kind }) => kind === "sign-up" || kind === "sign-off",
            ),
            people: participantItems(date, memberHref).map((item) => ({
              ...item,
              removeState: busy(
                (input) =>
                  input.kind === "remove" && input.memberId === item.memberId,
              ),
            })),
            isCancelled: date.isCancelled,
            canAdd: date.canManage && !date.isCancelled,
            notice: local.notice,
            dialog: dialogState(date),
          },
    onSignUp: () => start({ kind: "sign-up", id: dateId }),
    onSignOff: () => start({ kind: "sign-off", id: dateId }),
    onRemove: (memberId) => start({ kind: "remove", id: dateId, memberId }),
    onAdd: () =>
      setStored({
        dateId,
        notice: "none",
        dialog: { query: "", chosen: [], notice: "none" },
      }),
    onQueryChange: (query) => updateDialog({ query }),
    onChosenChange: (next) => updateDialog({ chosen: next }),
    onSubmit: () => {
      if (chosen.length > 0) {
        start({ kind: "add", id: dateId, memberIds: chosen });
      }
    },
    onClose: () => setStored({ ...local, dialog: null }),
  };
}

function initial(dateId: string): Local {
  return { dateId, notice: "none", dialog: null };
}

function shownChoices(
  choices: ReadState<ChoicesEntry>,
  date: ChargierenDateEntry,
  query: string,
): Extract<AddDialog, { kind: "open" }>["choices"] {
  switch (choices.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded": {
      const members = memberChoices(choices.data.members, date, query);
      return members.length === 0
        ? { kind: "nobody-found" }
        : { kind: "loaded", members };
    }
  }
}

function run(
  facade: ChargierenFacade,
  input: Input,
): Promise<DateParticipationOutcome> {
  switch (input.kind) {
    case "sign-up":
      return facade.signUp(input.id);
    case "sign-off":
      return facade.signOff(input.id);
    case "add":
      return facade.addParticipants(input.id, input.memberIds);
    case "remove":
      return facade.removeParticipant(input.id, input.memberId);
  }
}

function noticeOf(
  outcome: ReportedOutcome<DateParticipationOutcome>,
): ParticipationNotice {
  switch (outcome.kind) {
    case "changed":
      return "none";
    case "unknown-date":
    case "no-member":
    case "unknown-member":
    case "date-cancelled":
      return outcome.kind;
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}
