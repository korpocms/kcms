// Forbidden: TanStack Query outside the query module, in every form.
import { useQuery } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import type { QueryKey } from "@tanstack/react-query/build/modern/index";
export { useMutation } from "@tanstack/react-query";

type Observer = import("@tanstack/react-query").QueryObserver;
export const loadLibrary = () => import("@tanstack/react-query");

export const useAlphaQuery = (queryKey: QueryKey) => useQuery({ queryKey });
export type AlphaCache = { client: QueryClient; observer: Observer };

// Allowed: another TanStack library, and the hooks of the query module.
import { useRouter } from "@tanstack/react-router";
import { useRead } from "../../../../core/query/public-api/use-read";
export const useAlphaRead = () => [useRouter(), useRead()];
