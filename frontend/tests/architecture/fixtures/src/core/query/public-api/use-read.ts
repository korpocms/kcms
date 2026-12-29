// Allowed: the hooks of the query module use TanStack Query.
import { useQuery } from "@tanstack/react-query";
import { alphaKey } from "../internal/query-options";

export const useRead = () => useQuery({ queryKey: alphaKey });
