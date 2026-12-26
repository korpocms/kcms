import { useQuery } from "@tanstack/react-query";
import { directoryQuery } from "../view-models/member-queries";
import { useMembersFacade } from "./members-facade-context";

/**
 * The names of the association's people, first and last name, in the
 * order of the directory, for another feature's filter by person; empty
 * while they load.
 */
export function useMemberNames(): readonly string[] {
  const directory = useQuery(directoryQuery(useMembersFacade()));
  return (directory.data?.people ?? []).map(
    (person) => `${person.firstName} ${person.lastName}`,
  );
}
