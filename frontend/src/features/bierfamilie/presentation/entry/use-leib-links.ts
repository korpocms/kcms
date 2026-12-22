import { useQuery } from "@tanstack/react-query";
import type { LeibLinkView } from "../../domain/public-api/bierfamilie-facade";
import { linksQuery } from "../view-models/bierfamilie-queries";
import { useBierfamilieFacade } from "./bierfamilie-facade-context";

/**
 * The Leibbursch links that began from from to before to, each
 * YYYY-MM-DD, oldest first, such as for the timeline of the start page.
 * Empty if the caller may not see Bierfamilien; undefined while loading
 * or after a failure.
 */
export function useLeibLinks(
  from: string,
  to: string,
): readonly LeibLinkView[] | undefined {
  return useQuery(linksQuery(useBierfamilieFacade(), from, to)).data;
}
