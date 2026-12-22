import { useQuery } from "@tanstack/react-query";
import type { BierfamilieFacade } from "../../domain/public-api/bierfamilie-facade";
import type { SemesterLeibState } from "../views/semester-leib-view";
import { linksQuery } from "./bierfamilie-queries";

/**
 * The Leib relations that began from from to before to, each
 * YYYY-MM-DD, oldest first.
 */
export function useSemesterLeibViewModel(
  facade: BierfamilieFacade,
  from: string,
  to: string,
): SemesterLeibState {
  const links = useQuery(linksQuery(facade, from, to));
  if (links.isPending) {
    return { kind: "loading" };
  }
  if (links.isError) {
    return { kind: "failed" };
  }
  return { kind: "loaded", links: links.data };
}
