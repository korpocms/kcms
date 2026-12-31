import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  OrganizationEntry,
  OrganizationLinkEntry,
  OrganizationsFacade,
} from "../../domain/public-api/organizations-facade";
import type {
  DirectoryColours,
  DirectoryUmbrella,
  MaybeText,
} from "../views/directory-view";
import type {
  OrganizationPageContact,
  OrganizationPageItem,
  OrganizationPageLink,
  OrganizationPageState,
} from "../views/organization-page-view";
import { organizationRead } from "./organization-queries";

/**
 * The state of the page of the organization with the slug.
 * organizationHref is the address of another organization's page, such
 * as its mother's. organizationId is its ID once known.
 */
export function useOrganizationPageViewModel(
  facade: OrganizationsFacade,
  slug: string,
  organizationHref: (slug: string) => string,
): {
  readonly state: OrganizationPageState;
  readonly organizationId: string | null;
} {
  const page = useRead(organizationRead(facade, slug));
  switch (page.kind) {
    case "idle":
    case "loading":
      return { state: { kind: "loading" }, organizationId: null };
    case "failed":
      return { state: { kind: "failed" }, organizationId: null };
    case "loaded":
      return page.data === null
        ? { state: { kind: "unknown" }, organizationId: null }
        : {
            state: {
              kind: "loaded",
              organization: organizationPageItem(
                page.data,
                facade,
                organizationHref,
              ),
            },
            organizationId: page.data.id,
          };
  }
}

/** An organization as its page shows it. */
export function organizationPageItem(
  organization: OrganizationEntry,
  facade: Pick<OrganizationsFacade, "band" | "colourText" | "foundingDateText">,
  organizationHref: (slug: string) => string,
): OrganizationPageItem {
  const link = (other: OrganizationLinkEntry): OrganizationPageLink => ({
    id: other.id,
    href: organizationHref(other.slug),
    type: maybe(other.type),
    name: other.name,
    city: other.city,
  });
  const colours = organization.colours;
  return {
    name: organization.name,
    type: maybe(organization.type),
    abbreviation: maybe(organization.abbreviation),
    city: organization.city,
    umbrella: umbrella(organization.umbrella, organization.umbrellaNumber),
    status: organization.status,
    founded: maybe(
      organization.founded === null
        ? null
        : facade.foundingDateText(organization.founded),
    ),
    website:
      organization.website === null
        ? { kind: "empty" }
        : {
            kind: "link",
            text: organization.website,
            href: websiteHref(organization.website),
          },
    colours: coloursOf(colours, facade),
    contact: contact(organization.contact),
    mother: organization.mother === null ? [] : [link(organization.mother)],
    mergedInto:
      organization.mergedInto === null ? [] : [link(organization.mergedInto)],
    daughters: organization.daughters.map(link),
    mergedFrom: organization.mergedFrom.map(link),
    motto: maybe(organization.motto),
    colourVerse: maybe(organization.colourVerse),
    anthem: maybe(organization.anthem),
    foxVerse: maybe(organization.foxVerse),
  };
}

function coloursOf(
  colours: OrganizationEntry["colours"],
  facade: Pick<OrganizationsFacade, "band" | "colourText">,
): DirectoryColours {
  return colours === null
    ? { kind: "none" }
    : {
        kind: "band",
        parts: facade.band(colours),
        text: facade.colourText(colours),
      };
}

// Without any stored part there is nothing to show, as without the
// permission to see them.
function contact(
  details: OrganizationEntry["contact"],
): OrganizationPageContact {
  if (
    details === null ||
    Object.values(details).every((part) => part === null)
  ) {
    return { kind: "hidden" };
  }
  const place = [details.postalCode, details.locality]
    .filter((part) => part !== null)
    .join(" ");
  return {
    kind: "shown",
    addressExtra: maybe(details.addressExtra),
    street: maybe(details.street),
    place: maybe(place === "" ? null : place),
    phone:
      details.phone === null
        ? { kind: "empty" }
        : {
            kind: "link",
            text: details.phone,
            href: `tel:${details.phone.replace(/[^+\d]/g, "")}`,
          },
    email:
      details.email === null
        ? { kind: "empty" }
        : {
            kind: "link",
            text: details.email,
            href: `mailto:${details.email}`,
          },
  };
}

// A website stored without its scheme, such as "askania.example", still
// leads to the site rather than to a page of the app.
function websiteHref(website: string): string {
  return /^[a-z][a-z\d+.-]*:/i.test(website) ? website : `https://${website}`;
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
