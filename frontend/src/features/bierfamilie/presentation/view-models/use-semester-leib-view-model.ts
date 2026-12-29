import { useRead } from "../../../../core/query/public-api/use-read";
import type { BierfamilieFacade } from "../../domain/public-api/bierfamilie-facade";
import type { SemesterLeibState } from "../views/semester-leib-view";
import { linksRead } from "./bierfamilie-queries";

/**
 * The Leib relations that began from from to before to, each
 * YYYY-MM-DD, oldest first.
 */
export function useSemesterLeibViewModel(
  facade: BierfamilieFacade,
  from: string,
  to: string,
): SemesterLeibState {
  const links = useRead(linksRead(facade, from, to));
  switch (links.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return { kind: "loaded", links: links.data };
  }
}
