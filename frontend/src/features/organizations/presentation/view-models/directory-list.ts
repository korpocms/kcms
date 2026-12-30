import type { OrganizationSummaryEntry } from "../../domain/public-api/organizations-facade";
import type {
  DirectoryOrganization,
  DirectoryState,
  DirectoryTown,
} from "../views/directory-view";

// Names and cities sort as German readers expect, Ä with A.
const collator = new Intl.Collator("de-DE");

/**
 * The directory's list of the organizations of the register: the active
 * and suspended ones that every word of the query finds in their name,
 * Kürzel, type, or city, ignoring case, grouped by city and sorted by
 * city and name as German readers expect; empty when the register holds
 * none of them, noMatch when the query finds none.
 */
export function directoryList(
  organizations: readonly OrganizationSummaryEntry[],
  query: string,
  toRow: (organization: OrganizationSummaryEntry) => DirectoryOrganization,
): DirectoryState["list"] {
  const current = organizations.filter(isCurrent);
  if (current.length === 0) {
    return { kind: "empty" };
  }
  const words = query.toLocaleLowerCase("de-DE").split(/\s+/).filter(Boolean);
  const found = current.filter((organization) => {
    const text = [
      organization.name,
      organization.abbreviation,
      organization.type,
      organization.city,
    ]
      .filter((part) => part !== null)
      .join(" ")
      .toLocaleLowerCase("de-DE");
    return words.every((word) => text.includes(word));
  });
  if (found.length === 0) {
    return { kind: "noMatch" };
  }
  return { kind: "loaded", towns: towns(found, toRow), count: found.length };
}

// The directory leaves out what was dissolved or merged.
function isCurrent(organization: OrganizationSummaryEntry): boolean {
  switch (organization.status) {
    case "active":
    case "suspended":
      return true;
    case "dissolved":
    case "merged":
      return false;
  }
}

function towns(
  organizations: readonly OrganizationSummaryEntry[],
  toRow: (organization: OrganizationSummaryEntry) => DirectoryOrganization,
): readonly DirectoryTown[] {
  const byCity = new Map<string, OrganizationSummaryEntry[]>();
  for (const organization of organizations) {
    const town = byCity.get(organization.city) ?? [];
    town.push(organization);
    byCity.set(organization.city, town);
  }
  return [...byCity.entries()]
    .sort(([a], [b]) => collator.compare(a, b))
    .map(([city, entries]) => ({
      city,
      organizations: [...entries]
        .sort((a, b) => collator.compare(a.name, b.name))
        .map(toRow),
    }));
}
