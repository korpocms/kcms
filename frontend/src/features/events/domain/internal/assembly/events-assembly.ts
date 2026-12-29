import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
import { createEventsApiGateway } from "../../../data-access/events-api-gateway";
import type { EventsGateway } from "../../ports/events-gateway";

/**
 * The module-private wiring of the Events feature (ADR 026).
 */
export type EventsAssembly = {
  gateway(): EventsGateway;
};

/**
 * Builds the internal objects of the Events feature once.
 */
export function createEventsAssembly(rpc: LegacyRpcClient): EventsAssembly {
  let gateway: EventsGateway | null = null;
  return {
    gateway() {
      gateway ??= createEventsApiGateway(rpc);
      return gateway;
    },
  };
}
