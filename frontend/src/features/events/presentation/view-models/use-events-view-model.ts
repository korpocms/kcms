import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import type {
  EventDraft,
  EventEntry,
  EventsFacade,
} from "../../domain/public-api/events-facade";
import { dayOf, startOfDay, wallClock } from "../views/event-time";
import type {
  Choice,
  DoneChange,
  EventDialogState,
  EventForm,
  EventItem,
  EventMonth,
  EventsState,
  FieldProblem,
  Frequency,
} from "../views/events-view";
import {
  eventSemestersQuery,
  eventsQuery,
  obligationsQuery,
} from "./event-queries";
import { useChange } from "./use-change";

type Dialog = "none" | "create" | "edit" | "delete" | "skip";

/** Where the website shows the page of an event (PRD 007). */
const EVENT_PAGES = "/veranstaltungen/";

// ponytail: the API names the instance time zone only per event; a new
// event in an empty list assumes the default of ADR 038 until the API
// sends the zone without an event.
const DEFAULT_TIME_ZONE = "Europe/Berlin";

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
 * The state and actions of the event administration: the events of a
 * semester or a search, the chosen one, and the dialogs that change them.
 */
export function useEventsViewModel(facade: EventsFacade) {
  const [selectedId, setSelectedId] = useState<string>();
  // Undefined until the user picks one, so the current semester is shown.
  const [pickedSemesterId, setPickedSemesterId] = useState<string>();
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<Dialog>("none");
  const [form, setForm] = useState<EventForm>(emptyForm("", ""));
  const [skipDate, setSkipDate] = useState("");
  const [skipProblem, setSkipProblem] = useState<FieldProblem>("none");
  const change = useChange<DoneChange>();
  const semesters = useQuery(eventSemestersQuery(facade));
  const semesterId =
    pickedSemesterId ?? semesters.data?.currentSemesterId ?? "";
  const events = useQuery({
    ...eventsQuery(
      facade,
      semesterId === "" ? null : semesterId,
      useDeferredValue(search),
    ),
    enabled: !semesters.isPending,
  });
  const obligations = useQuery(obligationsQuery(facade));
  const entries = events.data ?? [];
  const selected = entries.find((entry) => entry.id === selectedId);
  const timeZone = entries[0]?.timeZone ?? DEFAULT_TIME_ZONE;
  const obligationOptions: readonly Choice[] = (obligations.data ?? []).map(
    (obligation) => ({
      value: obligation.id,
      label: `${obligation.displayName} (${obligation.abbreviation})`,
    }),
  );

  const open = (next: Dialog): void => {
    setDialog(next);
    change.clearNotice();
  };
  const close = (): void => setDialog("none");

  const state: EventsState = {
    list:
      events.isPending || semesters.isPending
        ? { kind: "loading" }
        : events.isError
          ? { kind: "failed" }
          : entries.length === 0
            ? { kind: "empty" }
            : { kind: "loaded", months: byMonth(entries.map(item)) },
    filter: {
      semesterId,
      semesterOptions: (semesters.data?.semesters ?? []).map((semester) => ({
        value: semester.id,
        label: semester.displayName,
      })),
      search,
    },
    selectedId,
    detail:
      selected === undefined
        ? { kind: "none" }
        : { kind: "existing", event: item(selected) },
    dialog: dialogState(),
    notice: change.notice,
    toast: change.toast,
    busy: change.busy,
  };

  function dialogState(): EventDialogState {
    switch (dialog) {
      case "none":
        return { kind: "none" };
      case "create":
      case "edit":
        return { kind: dialog, form, obligationOptions };
      case "delete":
        return { kind: "delete", title: selected?.title ?? "" };
      case "skip":
        return { kind: "skip", date: skipDate, dateProblem: skipProblem };
    }
  }

  const save = (): void => {
    const checked = checkedForm(form);
    if (checked.draft === null) {
      setForm(checked.form);
      return;
    }
    const draft: EventDraft = {
      ...checked.draft,
      id: dialog === "edit" ? (selectedId ?? null) : null,
    };
    change.run(() => facade.saveEvent(draft), {
      toast: "saved",
      onDone: (id) => {
        setSelectedId(id);
        close();
      },
    });
  };

  return {
    state,
    onSelect: (id: string) => {
      setSelectedId(id);
      change.clearNotice();
    },
    onSemesterChange: setPickedSemesterId,
    onSearchChange: setSearch,
    onCreate: () => {
      setForm(emptyForm(timeZone, obligations.data?.[0]?.id ?? ""));
      open("create");
    },
    onEdit: () => {
      if (selected !== undefined) {
        setForm(formOf(selected));
        open("edit");
      }
    },
    onDuplicate: () => {
      const id = selectedId;
      if (id !== undefined) {
        change.clearNotice();
        change.run(() => facade.duplicateEvent(id), {
          toast: "duplicated",
          onDone: setSelectedId,
        });
      }
    },
    onDelete: () => open("delete"),
    onSkip: () => {
      setSkipDate("");
      setSkipProblem("none");
      open("skip");
    },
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
    onSkipDateChange: (date: string) => {
      setSkipDate(date);
      setSkipProblem("none");
    },
    onDialogSubmit: () => {
      const id = selectedId ?? "";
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
            onDone: () => setSelectedId(undefined),
            onEnd: close,
          });
          return;
        case "skip":
          if (!DATE.test(skipDate)) {
            setSkipProblem("invalid");
            return;
          }
          change.run(() => facade.skipDate(id, skipDate, true), {
            toast: "skipped",
            onDone: close,
          });
          return;
      }
    },
    onDialogClose: close,
  };
}

function item(entry: EventEntry): EventItem {
  return {
    ...entry,
    place:
      entry.address === ""
        ? { kind: "house" }
        : { kind: "address", address: entry.address },
    visibility: entry.isPublic ? "public" : "internal",
    pagePath: `${EVENT_PAGES}${entry.slug}`,
    repetition:
      entry.recurrence === null
        ? { kind: "none" }
        : { kind: "repeats", ...entry.recurrence },
  };
}

/** The events arrive by start; months follow in the same order. */
function byMonth(items: readonly EventItem[]): EventMonth[] {
  const months: EventMonth[] = [];
  for (const event of items) {
    const { year, month } = wallClock(event.startsAt, event.timeZone);
    const key = `${year}-${month}`;
    const last = months.at(-1);
    if (last?.key === key) {
      months[months.length - 1] = { ...last, events: [...last.events, event] };
    } else {
      months.push({ key, year, month, events: [event] });
    }
  }
  return months;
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

function formOf(entry: EventEntry): EventForm {
  return {
    ...emptyForm(entry.timeZone, entry.obligation.id),
    title: entry.title,
    isAllDay: entry.isAllDay,
    startsAt: entry.startsAt,
    endsAt: entry.endsAt,
    startsOn: dayOf(entry.startsAt, entry.timeZone),
    endsOn: dayOf(entry.endsAt, entry.timeZone),
    locationName: entry.locationName,
    dressCode: entry.dressCode,
    address: entry.address,
    description: entry.description,
    visibility: entry.isPublic ? "public" : "internal",
    isCancelled: entry.isCancelled,
    repetition:
      entry.recurrence === null
        ? { kind: "none" }
        : {
            kind: "repeats",
            frequency: entry.recurrence.frequency,
            interval: String(entry.recurrence.interval),
            until: entry.recurrence.until,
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
