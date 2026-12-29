import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import { associationNameRead } from "../view-models/association-name-query";
import { useAssociationFacade } from "./association-facade-context";

/**
 * The name the app's frame shows: the name of the association, or
 * productName while it loads, while none is set, and when it could not
 * be loaded. It follows a save of the general settings right away.
 */
export function useAssociationName(productName: string): string {
  const facade = useAssociationFacade();
  return latestData(useRead(associationNameRead(facade))) ?? productName;
}
