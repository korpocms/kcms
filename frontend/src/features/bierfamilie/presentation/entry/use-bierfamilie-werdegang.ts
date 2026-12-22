import { useQuery } from "@tanstack/react-query";
import { profileQuery } from "../view-models/bierfamilie-queries";
import { useWerdegangTitles } from "../views/werdegang-titles";
import { useBierfamilieFacade } from "./bierfamilie-facade-context";

/**
 * An entry of the Werdegang on the profile page: the day of the form
 * YYYY-MM-DD and what happened.
 */
export type BierfamilieWerdegangEntry = {
  readonly id: string;
  readonly date: string;
  readonly title: string;
  readonly kind: "leib";
};

/**
 * The member's Bierfamilie as entries of the Werdegang: becoming the
 * Leibfux of the Leibbursch, and the Leibbursch of each Leibfux.
 * Undefined while loading, after a failure, or if the caller may not see
 * the Bierfamilie, or while the member is not known yet. It shares its query with the section, so the profile
 * loads it once.
 */
export function useBierfamilieWerdegang(
  memberId: string | undefined,
): readonly BierfamilieWerdegangEntry[] | undefined {
  const titles = useWerdegangTitles();
  const data = useQuery({
    ...profileQuery(useBierfamilieFacade(), memberId ?? ""),
    enabled: memberId !== undefined,
  }).data;
  if (data?.kind !== "visible") {
    return undefined;
  }
  const { leibbursch, leibfuechse } = data.profile;
  return [
    ...(leibbursch === null
      ? []
      : [
          {
            id: `bierfamilie-leibbursch-${leibbursch.memberId}`,
            date: leibbursch.since,
            title: titles.leibfux(leibbursch.name),
            kind: "leib" as const,
          },
        ]),
    ...leibfuechse.map((leibfux) => ({
      id: `bierfamilie-leibfux-${leibfux.memberId}`,
      date: leibfux.since,
      title: titles.leibbursch(leibfux.name),
      kind: "leib" as const,
    })),
  ];
}
