import { useState } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  EventDraft,
  EventPageEntry,
  EventsChangeOutcome,
  EventsFacade,
  EventsSaveOutcome,
} from "../../domain/public-api/events-facade";
import {
  dayOf,
  endOfDay,
  momentAt,
  startOfDay,
} from "../../../../core/clock/public-api/wall-clock";
import type {
  Choice,
  DoneChange,
  EventDialogState,
  EventEditorState,
  EventForm,
  FieldProblem,
  ManagedEvent,
} from "../views/events-view";
import { obligationsRead } from "./event-queries";
import { useChange } from "./use-change";

type Dialog = "none" | "create" | "edit" | "delete";

/** How long a new timed event lasts until its end is entered. */
const DEFAULT_DURATION_MS = 2 * 60 * 60 * 1000;

/** When an event created on a calendar day starts. */
const DEFAULT_START = "20:15";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const NO_PROBLEMS = {
  titleProblem: "none",
  startProblem: "none",
  endProblem: "none",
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
  const change = useChange<DoneChange>();
  const obligations = latestData(useRead(obligationsRead(facade))) ?? [];
  const obligationOptions: readonly Choice[] = obligations.map(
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
      setForm(emptyForm(options.timeZone, obligations[0]?.id ?? ""));
      open("create");
    },
    /** Creates an event on a day, YYYY-MM-DD, starting at 20:15. */
    createOn: (date: string) => {
      const startsAt = momentAt(date, DEFAULT_START, options.timeZone);
      setForm({
        ...emptyForm(options.timeZone, obligations[0]?.id ?? ""),
        startsAt,
        endsAt: new Date(
          Date.parse(startsAt) + DEFAULT_DURATION_MS,
        ).toISOString(),
        startsOn: date,
        endsOn: date,
      });
      open("create");
    },
    edit: (page: EventPageEntry) => {
      setForm(formOf(page));
      open("edit", page);
    },
    duplicate: (page: EventPageEntry) =>
      run(() => facade.duplicateEvent(page.eventId), "duplicated"),
    remove: (page: EventPageEntry) => open("delete", page),
    onFormChange: (next: EventForm) => setForm(completed(form, next)),
    onVisibilityChange: (value: string) =>
      setForm({
        ...form,
        visibility: value === "public" ? "public" : "internal",
      }),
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
      }
    },
    onDialogClose: close,
  };
}

/** The page of an event as its management actions need it. */
export function managedEvent(page: EventPageEntry): ManagedEvent {
  return { title: page.title };
}

function emptyForm(timeZone: string, obligationId: string): EventForm {
  return {
    title: "",
    isAllDay: false,
    isUntilEndOfDay: true,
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
    ...NO_PROBLEMS,
  };
}

function formOf(page: EventPageEntry): EventForm {
  return {
    ...emptyForm(page.timeZone, page.obligation?.id ?? ""),
    title: page.title,
    isAllDay: page.isAllDay,
    isUntilEndOfDay:
      !page.isAllDay &&
      page.endsAt ===
        endOfDay(dayOf(page.startsAt, page.timeZone), page.timeZone),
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
  const moment = (day: string, at: string): string | null =>
    form.isAllDay
      ? DATE.test(day)
        ? startOfDay(day, form.timeZone)
        : null
      : at === ""
        ? null
        : at;
  const start = moment(form.startsOn, form.startsAt);
  // Until the end of the day means the last second of the start's day.
  const end =
    !form.isAllDay && form.isUntilEndOfDay && start !== null
      ? endOfDay(dayOf(start, form.timeZone), form.timeZone)
      : moment(form.endsOn, form.endsAt);
  const problem = (isInvalid: boolean): FieldProblem =>
    isInvalid ? "invalid" : "none";
  const checked: EventForm = {
    ...form,
    titleProblem: problem(form.title.trim() === ""),
    startProblem: problem(start === null),
    endProblem: problem(end === null),
  };
  if (start === null || end === null || checked.titleProblem === "invalid") {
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
    },
  };
}
