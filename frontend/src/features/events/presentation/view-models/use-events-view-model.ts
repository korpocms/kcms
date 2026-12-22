import { useQueries, useQuery } from "@tanstack/react-query";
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
import { eventsQuery, obligationsQuery } from "./event-queries";
import { useChange } from "./use-change";
import {
  type MonthIndex,
  monthKey,
  useMonthRange,
  yearMonth,
} from "./use-month-range";
import { EVENT_PAGES } from "./use-occurrences-view-model";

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
 * The state and actions of the event administration: the events by
 * month around the current one, loaded as the user scrolls, or the
 * matches of a search; the chosen one; and the dialogs that change them.
 */
export function useEventsViewModel(facade: EventsFacade) {
  const [selectedId, setSelectedId] = useState<string>();
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<Dialog>("none");
  const [form, setForm] = useState<EventForm>(emptyForm("", ""));
  const [day, setDay] = useState("");
  const [dayProblem, setDayProblem] = useState<FieldProblem>("none");
  const change = useChange<DoneChange>();
  const range = useMonthRange();
  const searched = useDeferredValue(search).trim();
  const isSearching = searched !== "";
  const chunks = useQueries({
    queries: range.chunks.map((chunk) => ({
      ...eventsQuery(facade, chunk, ""),
      enabled: !isSearching,
    })),
  });
  const firstChunk = range.chunks[0] ?? { from: "", to: "" };
  const found = useQuery({
    ...eventsQuery(facade, firstChunk, searched),
    enabled: isSearching,
  });
  const lists = isSearching ? [found.data] : chunks.map((chunk) => chunk.data);
  const entries = lists.flatMap((list) => list?.events ?? []);
  const selected = entries.find((entry) => entry.id === selectedId);
  // UTC only applies before the first answer, when nothing can be created yet.
  const timeZone = lists.find((list) => list !== undefined)?.timeZone ?? "UTC";
  const monthState = (month: MonthIndex): EventMonth => {
    const chunk = chunks[range.chunkOf(month)];
    const base = { key: monthKey(month), ...yearMonth(month) };
    if (chunk === undefined || chunk.isPending) {
      return { ...base, content: { kind: "loading" } };
    }
    if (chunk.isError) {
      return { ...base, content: { kind: "failed" } };
    }
    return {
      ...base,
      content: {
        kind: "loaded",
        events: chunk.data.events
          .filter((entry) => startMonth(entry) === month)
          .map(item),
      },
    };
  };
  const obligations = useQuery(obligationsQuery(facade));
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
    list: isSearching
      ? {
          months: found.isError
            ? [failedMonth(range.currentMonth)]
            : byMonth((found.data?.events ?? []).map(item)),
          isEndless: false,
          scrollTo: { key: "", count: 0 },
        }
      : {
          months: range.months.map(monthState),
          isEndless: true,
          scrollTo: range.scrollTo,
        },
    search,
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
      case "cancelDate":
        return { kind: dialog, date: day, dateProblem: dayProblem };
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
    onDeselect: () => setSelectedId(undefined),
    onReachStart: range.extendStart,
    onReachEnd: range.extendEnd,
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
      setDay("");
      setDayProblem("none");
      open("skip");
    },
    onCancelDate: () => {
      setDay("");
      setDayProblem("none");
      open("cancelDate");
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
    onUnskip: (date: string) => {
      const id = selectedId;
      if (id !== undefined) {
        change.clearNotice();
        change.run(() => facade.skipDate(id, date, false), {
          toast: "unskipped",
        });
      }
    },
    onUncancel: (date: string) => {
      const id = selectedId;
      if (id !== undefined) {
        change.clearNotice();
        change.run(() => facade.cancelDate(id, date, false), {
          toast: "uncancelled",
        });
      }
    },
    onDialogDateChange: (date: string) => {
      setDay(date);
      setDayProblem("none");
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

function item(entry: EventEntry): EventItem {
  return {
    ...entry,
    place:
      entry.address === ""
        ? { kind: "house" }
        : { kind: "address", address: entry.address },
    visibility: entry.isPublic ? "public" : "internal",
    pageHref: `${EVENT_PAGES}${entry.slug}`,
    skipped:
      entry.skippedDates.length === 0
        ? { kind: "none" }
        : { kind: "dates", dates: entry.skippedDates },
    cancelled:
      entry.cancelledDates.length === 0
        ? { kind: "none" }
        : { kind: "dates", dates: entry.cancelledDates },
    repetition:
      entry.recurrence === null
        ? { kind: "none" }
        : { kind: "repeats", ...entry.recurrence },
  };
}

function startMonth(entry: EventEntry): MonthIndex {
  const { year, month } = wallClock(entry.startsAt, entry.timeZone);
  return year * 12 + month - 1;
}

function failedMonth(month: MonthIndex): EventMonth {
  return {
    key: monthKey(month),
    ...yearMonth(month),
    content: { kind: "failed" },
  };
}

/** The matches arrive by start; months follow in the same order. */
function byMonth(items: readonly EventItem[]): EventMonth[] {
  const months: EventMonth[] = [];
  for (const event of items) {
    const { year, month } = wallClock(event.startsAt, event.timeZone);
    const key = monthKey(year * 12 + month - 1);
    const last = months.at(-1);
    if (last?.key === key && last.content.kind === "loaded") {
      months[months.length - 1] = {
        ...last,
        content: { kind: "loaded", events: [...last.content.events, event] },
      };
    } else {
      months.push({
        key,
        year,
        month,
        content: { kind: "loaded", events: [event] },
      });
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
