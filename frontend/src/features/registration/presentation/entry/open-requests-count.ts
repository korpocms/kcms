import { useQuery } from "@tanstack/react-query";
import { REQUESTS_QUERY_KEY } from "../view-models/requests-query";
import { useRegistrationFacade } from "./registration-facade-context";

/**
 * The number of pending registration requests, or undefined while it is
 * loading, failed, or disabled. Enable it only for users who hold
 * registration.requests.manage: disabled, it never calls the API.
 */
export function useOpenRequestCount(enabled: boolean): number | undefined {
  const facade = useRegistrationFacade();
  const requests = useQuery({
    queryKey: REQUESTS_QUERY_KEY,
    queryFn: () => facade.requests(false),
    enabled,
  });
  return requests.data?.length;
}
