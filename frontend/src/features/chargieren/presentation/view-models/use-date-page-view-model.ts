import { useState } from "react";
import { wallClock } from "../../../../core/clock/public-api/wall-clock";
import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  ChargierenDateEntry,
  ChargierenFacade,
} from "../../domain/public-api/chargieren-facade";
import type { DateItem, DateState, HostMark } from "../views/date-details-view";
import { dateRead } from "./chargieren-queries";
import type { MemberHref } from "./participation";
import { useDateEditor } from "./use-date-editor";
import { useParticipation } from "./use-participation";

/**
 * The state of the page of a Chargiertermin with the dialogs that change
 * it, or missing when there is none or the user may not see it; both
 * look the same (ADR 039). onDeleted leads away from the page, memberHref
 * to the page of a participant; useHostMark is called on every render.
 */
export function useDatePageViewModel(
  facade: ChargierenFacade,
  slug: string,
  onDeleted: () => void,
  useHostMark: (hostId: string | null) => HostMark,
  memberHref: MemberHref,
) {
  const read = useRead(dateRead(facade, slug));
  // The page waits for the way out instead of showing that it is missing.
  const [isDeleted, setDeleted] = useState(false);
  const date = latestData(read) ?? null;
  const hostMark = useHostMark(date?.host?.id ?? null);
  const editor = useDateEditor(facade, {
    initial: "none",
    timeZone: date?.timeZone ?? "UTC",
    onDeleted: () => {
      setDeleted(true);
      onDeleted();
    },
  });
  const participation = useParticipation(
    facade,
    isDeleted ? null : date,
    memberHref,
  );
  if (read.kind === "loaded" && read.data === null && !isDeleted) {
    return "missing";
  }
  const withDate = (action: (date: ChargierenDateEntry) => void) => () => {
    if (date !== null) {
      action(date);
    }
  };
  return {
    hostMark,
    state: isDeleted ? { kind: "loading" as const } : stateOf(read.kind, date),
    management:
      date?.canManage === true && !isDeleted
        ? { kind: "manage" as const, editor: editor.state }
        : { kind: "none" as const },
    participation,
    onEdit: withDate(editor.edit),
    onDelete: withDate(editor.remove),
    onFormChange: editor.onFormChange,
    onDialogSubmit: editor.onSubmit,
    onDialogClose: editor.onClose,
  };
}

/** A failed refresh keeps showing what is known. */
function stateOf(
  kind: "idle" | "loading" | "failed" | "loaded",
  date: ChargierenDateEntry | null,
): DateState {
  if (date !== null) {
    return { kind: "loaded", date: dateItem(date) };
  }
  return { kind: kind === "failed" ? "failed" : "loading" };
}

/** A Chargiertermin as the views show it. */
export function dateItem(date: ChargierenDateEntry): DateItem {
  return {
    name: date.name,
    start: wallClock(date.startsAt, date.timeZone),
    isAllDay: date.isAllDay,
    hostName: date.host?.name ?? "",
    location: date.location,
    dressCode: date.dressCode,
    isCancelled: date.isCancelled,
  };
}
