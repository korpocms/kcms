import type { ReadState } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  OrganizationSummaryEntry,
  OrganizationsFacade,
} from "../../domain/public-api/organizations-facade";
import type {
  DirectoryOrganization,
  DirectoryState,
  DirectoryUmbrella,
  MaybeText,
} from "../views/directory-view";
import { directoryList } from "./directory-list";
import { organizationsRead } from "./organization-queries";

/**
 * The state and actions of the Korporationsverzeichnis: the active and
 * suspended organizations of the register that every word of the query
 * finds in their name, Kürzel, type, or city, grouped by city. query is
 * the search in the address; onQueryChange gets the changed one, and
 * organizationHref is the address of an organization's page.
 */
export function useDirectoryViewModel(
  facade: OrganizationsFacade,
  address: {
    readonly query: string;
    readonly onQueryChange: (query: string) => void;
    readonly organizationHref: (slug: string) => string;
  },
) {
  const organizations = useRead(organizationsRead(facade));
  const state: DirectoryState = {
    query: address.query,
    list: listState(organizations, address.query, (organization) =>
      row(organization, facade, address.organizationHref),
    ),
  };
  return { state, onQueryChange: address.onQueryChange };
}

function listState(
  organizations: ReadState<readonly OrganizationSummaryEntry[]>,
  query: string,
  toRow: (organization: OrganizationSummaryEntry) => DirectoryOrganization,
): DirectoryState["list"] {
  switch (organizations.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return directoryList(organizations.data, query, toRow);
  }
}

function row(
  organization: OrganizationSummaryEntry,
  facade: OrganizationsFacade,
  organizationHref: (slug: string) => string,
): DirectoryOrganization {
  const colours = organization.colours;
  return {
    id: organization.id,
    href: organizationHref(organization.slug),
    name: organization.name,
    type: maybe(organization.type),
    abbreviation: maybe(organization.abbreviation),
    umbrella: umbrella(organization.umbrella, organization.umbrellaNumber),
    status: organization.status === "suspended" ? "suspended" : "active",
    colours:
      colours === null
        ? { kind: "none" }
        : {
            kind: "band",
            parts: facade.band(colours),
            text: facade.colourText(colours),
          },
  };
}

function maybe(text: string | null): MaybeText {
  return text === null ? { kind: "empty" } : { kind: "text", text };
}

// A number without its Dachverband says nothing, so it is left out.
function umbrella(
  name: string | null,
  number: string | null,
): DirectoryUmbrella {
  if (name === null) {
    return { kind: "none" };
  }
  return number === null
    ? { kind: "named", umbrella: name }
    : { kind: "numbered", umbrella: name, number };
}
