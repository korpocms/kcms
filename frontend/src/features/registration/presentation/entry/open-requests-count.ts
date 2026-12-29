import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import { requestsRead } from "../view-models/requests-query";
import { useRegistrationFacade } from "./registration-facade-context";

/**
 * The number of pending registration requests, or undefined while it is
 * loading, failed, or disabled. Enable it only for users who hold
 * registration.requests.manage: disabled, it never calls the API.
 */
export function useOpenRequestCount(enabled: boolean): number | undefined {
  const facade = useRegistrationFacade();
  const requests = useRead(enabled ? requestsRead(facade) : null);
  return latestData(requests)?.length;
}
