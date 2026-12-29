import type { LegacyRpcClient } from "../../../../../core/network/public-api/legacy-clients";
import { createBirthdaysApiGateway } from "../../../data-access/birthdays-api-gateway";
import type { BirthdaysGateway } from "../../ports/birthdays-gateway";

/**
 * The module-private wiring of the Birthdays feature (ADR 026).
 */
export type BirthdaysAssembly = {
  gateway(): BirthdaysGateway;
};

/**
 * Builds the internal objects of the Birthdays feature once.
 */
export function createBirthdaysAssembly(
  rpc: LegacyRpcClient,
): BirthdaysAssembly {
  let gateway: BirthdaysGateway | null = null;
  return {
    gateway() {
      gateway ??= createBirthdaysApiGateway(rpc);
      return gateway;
    },
  };
}
