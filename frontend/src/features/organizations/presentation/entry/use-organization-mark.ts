import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type { BandPartEntry } from "../../domain/public-api/organizations-facade";
import { organizationsRead } from "../view-models/organization-queries";
import { useOrganizationsFacade } from "./organizations-facade-context";

/**
 * How another feature shows an organization it refers to: the slug of
 * its page and its band with the colours as text, null without colours.
 */
export type OrganizationMark = {
  readonly slug: string;
  readonly band: {
    readonly parts: readonly BandPartEntry[];
    readonly text: string;
  } | null;
};

/**
 * The mark of the organization with the ID. Undefined while loading,
 * after a failure, if the register has no such organization, or while
 * the ID is null, which loads nothing. It shares its read with the
 * Korporationsverzeichnis, so several marks load the register once.
 */
export function useOrganizationMark(
  organizationId: string | null,
): OrganizationMark | undefined {
  const facade = useOrganizationsFacade();
  const organization = latestData(
    useRead(organizationId === null ? null : organizationsRead(facade)),
  )?.find((entry) => entry.id === organizationId);
  if (organization === undefined) {
    return undefined;
  }
  const { slug, colours } = organization;
  return {
    slug,
    band:
      colours === null
        ? null
        : { parts: facade.band(colours), text: facade.colourText(colours) },
  };
}
