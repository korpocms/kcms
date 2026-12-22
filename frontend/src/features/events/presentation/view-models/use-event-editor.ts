import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type {
  EventDraft,
  EventPageEntry,
  EventsChangeOutcome,
  EventsFacade,
  EventsSaveOutcome,
} from "../../domain/public-api/events-facade";
import { dayOf, startOfDay } from "../views/event-time";
import type {
  Choice,
  DoneChange,
  EventDialogState,
  EventEditorState,
  EventForm,
  FieldProblem,
  Frequency,
  ManagedEvent,
} from "../views/events-view";
import { obligationsQuery } from "./event-queries";
import { useChange } from "./use-change";

type Dialog = "none" | "create" | "edit" | "delete" | "skip" | "cancelDate";

/** How long a new timed event lasts until its end is entered. */
const DEFAULT_DURATION_MS = 2 * 60 * 60 * 1000;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const NO_PROBLEMS = {
  titleProblem: "none",
  startProblem: "none",
  endProblem: "none",
  intervalProblem: "none",
  untilProblem: "none",
} as const;

/**
 * The dialogs that create and change events, for a page that offers
 * them to those who manage events. Actions on an existing event name it
 * by its page; onDeleted runs after the event was deleted.
 */
export function useEventEditor(
  facade: EventsFacade,
  options: { readonly timeZone: string; readonly onDeleted: () => void },
) {
  const [dialog, setDialog] = useState<Dialog>("none");
  // The event the open dialog changes, none while creating.
  const [target, setTarget] = useState<{ id: string; title: string }>();
  const [form, setForm] = useState<EventForm>(emptyForm("", ""));
  const [day, setDay] = useState("");
  const [dayProblem, setDayProblem] = useState<FieldProblem>("none");
  const change = useChange<DoneChange>();
  const obligations = useQuery(obligationsQuery(facade));
  const obligationOptions: readonly Choice[] = (obligations.data ?? []).map(
    (obligation) => ({
      value: obligation.id,
      label: `${obligation.displayName} (${obligation.abbreviation})`,
    }),
  );

  const open = (next: Dialog, page?: EventPageEntry): void => {
    setTarget(
      page === undefined ? undefined : { id: page.eventId, title: page.title },
    );
    setDialog(next);
    change.clearNotice();
  };
  const close = (): void => setDialog("none");
  const askDay = (next: "skip" | "cancelDate", page: EventPageEntry): void => {
    setDay("");
    setDayProblem("none");
    open(next, page);
  };
  const run = (
    action: () => Promise<EventsChangeOutcome | EventsSaveOutcome>,
    toast: DoneChange,
  ): void => {
    change.clearNotice();
    change.run(action, { toast });
  };

  const dialogState = (): EventDialogState => {
    switch (dialog) {
      case "none":
        return { kind: "none" };
      case "create":
      case "edit":
        return { kind: dialog, form, obligationOptions };
      case "delete":
        return { kind: "delete", title: target?.title ?? "" };
      case "skip":
      case "cancelDate":
        return { kind: dialog, date: day, dateProblem: dayProblem };
    }
  };

  const save = (): void => {
    const checked = checkedForm(form);
    if (checked.draft === null) {
      setForm(checked.form);
      return;
    }
    const draft: EventDraft = {
      ...checked.draft,
      id: dialog === "edit" ? (target?.id ?? null) : null,
    };
    change.run(() => facade.saveEvent(draft), {
      toast: "saved",
      onDone: close,
    });
  };

  const state: EventEditorState = {
    dialog: dialogState(),
    notice: change.notice,
    toast: change.toast,
    busy: change.busy,
  };

  return {
    state,
    create: () => {
      setForm(emptyForm(options.timeZone, obligations.data?.[0]?.id ?? ""));
      open("create");
    },
    edit: (page: EventPageEntry) => {
      setForm(formOf(page));
      open("edit", page);
    },
    duplicate: (page: EventPageEntry) =>
      run(() => facade.duplicateEvent(page.eventId), "duplicated"),
    remove: (page: EventPageEntry) => open("delete", page),
    skip: (page: EventPageEntry) => askDay("skip", page),
    cancelDate: (page: EventPageEntry) => askDay("cancelDate", page),
    unskip: (page: EventPageEntry, date: string) =>
      run(() => facade.skipDate(page.eventId, date, false), "unskipped"),
    uncancel: (page: EventPageEntry, date: string) =>
      run(() => facade.cancelDate(page.eventId, date, false), "uncancelled"),
    onFormChange: (next: EventForm) => setForm(completed(form, next)),
    onVisibilityChange: (value: string) =>
      setForm({
        ...form,
        visibility: value === "public" ? "public" : "internal",
      }),
    onFrequencyChange: (value: string) =>
      setForm(
        form.repetition.kind === "repeats"
          ? {
              ...form,
              repetition: { ...form.repetition, frequency: frequency(value) },
            }
          : form,
      ),
    onDialogDateChange: (date: string) => {
      setDay(date);
      setDayProblem("none");
    },
    onDialogSubmit: () => {
      const id = target?.id ?? "";
      switch (dialog) {
        case "none":
          return;
        case "create":
        case "edit":
          save();
          return;
        case "delete":
          change.run(() => facade.deleteEvent(id), {
            toast: "deleted",
            onDone: options.onDeleted,
            onEnd: close,
          });
          return;
        case "skip":
        case "cancelDate":
          if (!DATE.test(day)) {
            setDayProblem("invalid");
            return;
          }
          change.run(
            () =>
              dialog === "skip"
                ? facade.skipDate(id, day, true)
                : facade.cancelDate(id, day, true),
            {
              toast: dialog === "skip" ? "skipped" : "cancelledDate",
              onDone: close,
            },
          );
          return;
      }
    },
    onDialogClose: close,
  };
}

/** The page of an event as its management actions need it. */
export function managedEvent(page: EventPageEntry): ManagedEvent {
  return {
    title: page.title,
    repeats: page.recurrence !== null,
    skipped:
      page.skippedDates.length === 0
        ? { kind: "none" }
        : { kind: "dates", dates: page.skippedDates },
    cancelled:
      page.cancelledDates.length === 0
        ? { kind: "none" }
        : { kind: "dates", dates: page.cancelledDates },
  };
}

function emptyForm(timeZone: string, obligationId: string): EventForm {
  return {
    title: "",
    isAllDay: false,
    startsAt: "",
    endsAt: "",
    startsOn: "",
    endsOn: "",
    timeZone,
    locationName: "",
    dressCode: "",
    address: "",
    description: "",
    obligationId,
    visibility: "internal",
    isCancelled: false,
    repetition: { kind: "none" },
    ...NO_PROBLEMS,
  };
}

function formOf(page: EventPageEntry): EventForm {
  return {
    ...emptyForm(page.timeZone, page.obligation?.id ?? ""),
    title: page.title,
    isAllDay: page.isAllDay,
    startsAt: page.startsAt,
    endsAt: page.endsAt,
    startsOn: dayOf(page.startsAt, page.timeZone),
    endsOn: dayOf(page.endsAt, page.timeZone),
    locationName: page.locationName,
    dressCode: page.dressCode,
    address: page.address,
    description: page.description,
    visibility: page.isPublic ? "public" : "internal",
    isCancelled: page.isCancelled,
    repetition:
      page.recurrence === null
        ? { kind: "none" }
        : {
            kind: "repeats",
            frequency: page.recurrence.frequency,
            interval: String(page.recurrence.interval),
            until: page.recurrence.until,
          },
  };
}

/**
 * The typed form with its problems cleared. A new start moves the end
 * along, keeping the duration, or fills an empty end, so a Kneipe needs
 * only its start.
 */
function completed(last: EventForm, next: EventForm): EventForm {
  const startMoved =
    next.startsAt !== last.startsAt &&
    next.startsAt !== "" &&
    next.endsAt === last.endsAt;
  const duration =
    last.startsAt === "" || last.endsAt === ""
      ? DEFAULT_DURATION_MS
      : Date.parse(last.endsAt) - Date.parse(last.startsAt);
  const endsAt = startMoved
    ? new Date(Date.parse(next.startsAt) + duration).toISOString()
    : next.endsAt;
  const turnedAllDay = next.isAllDay && !last.isAllDay;
  const startsOn =
    turnedAllDay && next.startsOn === "" && next.startsAt !== ""
      ? dayOf(next.startsAt, next.timeZone)
      : next.startsOn;
  const endsOn =
    next.endsOn !== ""
      ? next.endsOn
      : turnedAllDay && endsAt !== ""
        ? dayOf(endsAt, next.timeZone)
        : startsOn;
  return { ...next, endsAt, startsOn, endsOn, ...NO_PROBLEMS };
}

/** The form with its problems, and the event to send if it has none. */
function checkedForm(form: EventForm): {
  form: EventForm;
  draft: Omit<EventDraft, "id"> | null;
} {
  const repetition = form.repetition;
  const interval =
    repetition.kind === "repeats" && /^\d+$/.test(repetition.interval)
      ? Number(repetition.interval)
      : 0;
  const moment = (day: string, at: string): string | null =>
    form.isAllDay
      ? DATE.test(day)
        ? startOfDay(day, form.timeZone)
        : null
      : at === ""
        ? null
        : at;
  const start = moment(form.startsOn, form.startsAt);
  const end = moment(form.endsOn, form.endsAt);
  const problem = (isInvalid: boolean): FieldProblem =>
    isInvalid ? "invalid" : "none";
  const checked: EventForm = {
    ...form,
    titleProblem: problem(form.title.trim() === ""),
    startProblem: problem(start === null),
    endProblem: problem(end === null),
    intervalProblem: problem(repetition.kind === "repeats" && interval < 1),
    untilProblem: problem(
      repetition.kind === "repeats" && !DATE.test(repetition.until),
    ),
  };
  const hasProblem = [
    checked.titleProblem,
    checked.intervalProblem,
    checked.untilProblem,
  ].includes("invalid");
  if (start === null || end === null || hasProblem) {
    return { form: checked, draft: null };
  }
  return {
    form: checked,
    draft: {
      title: form.title,
      description: form.description,
      locationName: form.locationName,
      address: form.address,
      dressCode: form.dressCode,
      startsAt: start,
      endsAt: end,
      isAllDay: form.isAllDay,
      isPublic: form.visibility === "public",
      obligationId: form.obligationId,
      isCancelled: form.isCancelled,
      recurrence:
        repetition.kind === "repeats"
          ? {
              frequency: repetition.frequency,
              interval,
              until: repetition.until,
            }
          : null,
    },
  };
}

function frequency(value: string): Frequency {
  switch (value) {
    case "daily":
    case "monthly":
      return value;
    default:
      return "weekly";
  }
}
