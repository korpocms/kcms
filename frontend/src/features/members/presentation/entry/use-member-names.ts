import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import { directoryRead } from "../view-models/member-queries";
import { useMembersFacade } from "./members-facade-context";

/**
 * The names of the association's people, first and last name, in the
 * order of the directory, for another feature's filter by person; empty
 * while they load.
 */
export function useMemberNames(): readonly string[] {
  const directory = useRead(directoryRead(useMembersFacade()));
  return (latestData(directory)?.people ?? []).map(
    (person) => `${person.firstName} ${person.lastName}`,
  );
}
