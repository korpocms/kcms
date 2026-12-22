import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  CalendarEvent,
  ChangeOutcome,
  EventSemesters,
  FeedLinks,
  Obligation,
  SaveOutcome,
} from "../domain/model/events";
import type { EventsGateway } from "../domain/ports/events-gateway";
import type { components, operations } from "./events-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const UNPROCESSABLE = 422;

/** The EventsErrorCode of the Events API spec that the screens tell apart. */
const REFUSALS: ReadonlyMap<number, Exclude<ChangeOutcome, "done">> = new Map([
  [2, "title-missing"],
  [3, "ends-before-start"],
  [5, "invalid-recurrence"],
  [7, "outside-series"],
  [8, "in-use"],
]);

/**
 * The EventsGateway on the Events operations of the API (PRD 007).
 * Business errors become a refused outcome; every other error is thrown.
 */
export function createEventsApiGateway(rpc: RpcClient): EventsGateway {
  const refusal = (error: unknown): Exclude<ChangeOutcome, "done"> => {
    if (error instanceof ApiProblem && error.status === UNPROCESSABLE) {
      return REFUSALS.get(error.code ?? 0) ?? "refused";
    }
    throw error;
  };
  const change = async <Operation extends keyof operations>(
    operation: Operation,
    body: Body<Operation>,
  ): Promise<ChangeOutcome> => {
    try {
      await rpc.call<unknown>(operation, body);
      return "done";
    } catch (error) {
      return refusal(error);
    }
  };
  const save = async <Operation extends keyof operations>(
    operation: Operation,
    body: Body<Operation>,
  ): Promise<SaveOutcome> => {
    try {
      const saved = await rpc.call<{ readonly id: string }>(operation, body);
      return { outcome: "done", id: saved.id };
    } catch (error) {
      return { outcome: refusal(error) };
    }
  };
  return {
    async events(filter): Promise<readonly CalendarEvent[]> {
      const body: Body<"v1/events.list"> = { ...filter };
      return (
        await rpc.call<Schemas["EventList"]>("v1/events.list", body)
      ).events.map(toEvent);
    },
    saveEvent({ isAllDay, isCancelled, ...event }) {
      return save("v1/events.save", {
        ...event,
        allDay: isAllDay,
        cancelled: isCancelled,
      });
    },
    deleteEvent(id) {
      return change("v1/events.delete", { id });
    },
    duplicateEvent(id) {
      return save("v1/events.duplicate", { id });
    },
    skipDate({ eventId, date, isSkipped }) {
      return change("v1/events.skips.set", {
        eventId,
        date,
        skipped: isSkipped,
      });
    },
    semesters(): Promise<EventSemesters> {
      const body: Body<"v1/events.semesters.list"> = {};
      return rpc.call<Schemas["EventSemesterList"]>(
        "v1/events.semesters.list",
        body,
      );
    },
    async obligations(): Promise<readonly Obligation[]> {
      const body: Body<"v1/events.obligations.list"> = {};
      return (
        await rpc.call<Schemas["ObligationList"]>(
          "v1/events.obligations.list",
          body,
        )
      ).obligations;
    },
    saveObligation(obligation) {
      return save("v1/events.obligations.save", { ...obligation });
    },
    reorderObligations(ids) {
      return change("v1/events.obligations.reorder", { ids: [...ids] });
    },
    deleteObligation(id) {
      return change("v1/events.obligations.delete", { id });
    },
    feeds(): Promise<FeedLinks> {
      const body: Body<"v1/events.feed.get"> = {};
      return rpc.call<Schemas["FeedLinks"]>("v1/events.feed.get", body);
    },
    renewFeed(): Promise<FeedLinks> {
      const body: Body<"v1/events.feed.renew"> = {};
      return rpc.call<Schemas["FeedLinks"]>("v1/events.feed.renew", body);
    },
  };
}

function toEvent({
  allDay,
  cancelled,
  sequence: _sequence,
  ...event
}: Schemas["Event"]): CalendarEvent {
  return { ...event, isAllDay: allDay, isCancelled: cancelled };
}
