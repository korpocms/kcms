import { RequestPriority } from "../../../core/network/public-api/request-options";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import type {
  CalendarEvent,
  ChangeOutcome,
  ChangeRefusal,
  EventList,
  EventPage,
  FeedLinks,
  Obligation,
  OccurrenceList,
  SaveOutcome,
  VisibleEvent,
} from "../domain/model/events";
import type { EventsGateway } from "../domain/ports/events-gateway";
import type { components, operations } from "./events-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const UNPROCESSABLE = 422;
/** EventsErrorCode UnknownEvent of the Events API spec. */
const UNKNOWN_EVENT = 1;

/** The EventsErrorCode of the Events API spec that the screens tell apart. */
const REFUSALS: ReadonlyMap<number, ChangeRefusal> = new Map([
  [2, "title-missing"],
  [3, "ends-before-start"],
  [8, "in-use"],
]);

/** Sent once: a repetition could create the event or duty twice. */
const ONCE = { retries: 0 };

/**
 * The EventsGateway on the Events operations of the API (PRD 007).
 * Business errors become a refusal; every other failure is passed on.
 */
export function createEventsApiGateway(rpc: RpcClient): EventsGateway {
  const change = async <Operation extends keyof operations>(
    operation: Operation,
    body: Body<Operation>,
  ): Promise<ChangeOutcome> => {
    const result = await rpc.call<unknown>(operation, body);
    return result.kind === "success" ? { kind: "done" } : refusedOr(result);
  };
  const save = async <Operation extends keyof operations>(
    operation: Operation,
    body: Body<Operation>,
  ): Promise<SaveOutcome> => {
    const result = await rpc.call<{ readonly id: string }>(
      operation,
      body,
      ONCE,
    );
    return result.kind === "success"
      ? { kind: "done", id: result.data.id }
      : refusedOr(result);
  };
  return {
    async events(filter, signal): Promise<RequestResult<EventList>> {
      const body: Body<"v1/events.list"> = { ...filter };
      const result = await rpc.call<Schemas["EventList"]>(
        "v1/events.list",
        body,
        { signal },
      );
      if (result.kind !== "success") {
        return result;
      }
      const list = result.data;
      return {
        kind: "success",
        data: { ...list, events: list.events.map(toEvent) },
      };
    },
    async occurrences(range, signal): Promise<RequestResult<OccurrenceList>> {
      const body: Body<"v1/events.occurrences"> = { ...range };
      const result = await rpc.call<Schemas["OccurrenceList"]>(
        "v1/events.occurrences",
        body,
        { signal, priority: RequestPriority.Background },
      );
      if (result.kind !== "success") {
        return result;
      }
      const list = result.data;
      return {
        kind: "success",
        data: {
          ...list,
          occurrences: list.occurrences.map((occurrence) => ({
            ...visible(occurrence),
            date: occurrence.date,
          })),
        },
      };
    },
    async page(slug, signal): Promise<RequestResult<EventPage | null>> {
      const body: Body<"v1/events.page"> = { slug };
      const result = await rpc.call<Schemas["EventPage"]>(
        "v1/events.page",
        body,
        { signal },
      );
      if (result.kind === "success") {
        const page = result.data;
        return {
          kind: "success",
          data: { ...visible(page), timeZone: page.timeZone },
        };
      }
      return result.kind === "serverError" &&
        result.status === UNPROCESSABLE &&
        result.code === UNKNOWN_EVENT
        ? { kind: "success", data: null }
        : result;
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
    async obligations(signal): Promise<RequestResult<readonly Obligation[]>> {
      const body: Body<"v1/events.obligations.list"> = {};
      const result = await rpc.call<Schemas["ObligationList"]>(
        "v1/events.obligations.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.obligations }
        : result;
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
    feeds(signal): Promise<RequestResult<FeedLinks>> {
      const body: Body<"v1/events.feed.get"> = {};
      return rpc.call<Schemas["FeedLinks"]>("v1/events.feed.get", body, {
        signal,
      });
    },
    renewFeed(): Promise<RequestResult<FeedLinks>> {
      const body: Body<"v1/events.feed.renew"> = {};
      return rpc.call<Schemas["FeedLinks"]>("v1/events.feed.renew", body);
    },
  };
}

function refusedOr(
  failure: RequestFailure,
): { readonly kind: ChangeRefusal } | RequestFailure {
  return failure.kind === "serverError" && failure.status === UNPROCESSABLE
    ? { kind: REFUSALS.get(failure.code ?? 0) ?? "refused" }
    : failure;
}

function toEvent({
  allDay,
  cancelled,
  sequence: _sequence,
  ...event
}: Schemas["Event"]): CalendarEvent {
  return { ...event, isAllDay: allDay, isCancelled: cancelled };
}

function visible(
  event: Schemas["Occurrence"] | Schemas["EventPage"],
): VisibleEvent {
  return {
    eventId: event.eventId,
    slug: event.slug,
    title: event.title,
    description: event.description,
    locationName: event.locationName,
    address: event.address,
    dressCode: event.dressCode,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    isAllDay: event.allDay,
    isPublic: event.isPublic,
    isCancelled: event.cancelled,
    obligation: event.obligation,
  };
}
