import type {
  OrganizationStatusEntry,
  OrganizationSummaryEntry,
} from "../../domain/public-api/organizations-facade";
import type { ManageFieldOption as FieldOption } from "../views/manage-view";

// Names sort as German readers expect, Ä with A.
const collator = new Intl.Collator("de-DE");

/** The ID of the filter option for organizations without a value. */
export const NO_VALUE = "none";

/** Every status, in the order the filter lists them. */
export const STATUSES: readonly OrganizationStatusEntry[] = [
  "active",
  "suspended",
  "dissolved",
  "merged",
];

/** The statuses the list shows until the filter is changed. */
export const CURRENT_STATUSES: readonly OrganizationStatusEntry[] = [
  "active",
  "suspended",
];

/** What the filter lets through: option IDs per section. */
export type ListFilter = {
  readonly types: readonly string[];
  readonly umbrellas: readonly string[];
  readonly statuses: readonly string[];
};

/** The filter option of a field's value, or of no value. */
export function optionOf(value: string | null): string {
  return value === null ? NO_VALUE : `named:${value}`;
}

/**
 * The options of the filter by a field: every value the organizations
 * use, sorted, then none if any organization has no value.
 */
export function fieldOptions(
  organizations: readonly OrganizationSummaryEntry[],
  field: (organization: OrganizationSummaryEntry) => string | null,
): readonly FieldOption[] {
  const values = organizations.map(field);
  const named = [...new Set(values.filter((value) => value !== null))].sort(
    (a, b) => collator.compare(a, b),
  );
  return [
    ...named.map(
      (label): FieldOption => ({ id: optionOf(label), kind: "named", label }),
    ),
    ...(values.includes(null) ? [{ id: NO_VALUE, kind: "none" as const }] : []),
  ];
}

/** The values a field uses, sorted, as suggestions while typing it. */
export function valuesInUse(
  organizations: readonly OrganizationSummaryEntry[],
  field: (organization: OrganizationSummaryEntry) => string | null,
): readonly string[] {
  return fieldOptions(organizations, field).flatMap((option) =>
    option.kind === "named" ? [option.label] : [],
  );
}

/**
 * The organizations that every word of the query finds in their name,
 * Kürzel, type, or city, ignoring case, and that the filter lets
 * through, sorted by name and city as German readers expect.
 */
export function manageList(
  organizations: readonly OrganizationSummaryEntry[],
  query: string,
  filter: ListFilter,
): readonly OrganizationSummaryEntry[] {
  const words = query.toLocaleLowerCase("de-DE").split(/\s+/).filter(Boolean);
  return organizations
    .filter(
      (organization) =>
        filter.types.includes(optionOf(organization.type)) &&
        filter.umbrellas.includes(optionOf(organization.umbrella)) &&
        filter.statuses.includes(organization.status) &&
        matches(organization, words),
    )
    .sort(byName);
}

/** Sorts organizations by name, then by city. */
export function byName(
  a: { readonly name: string; readonly city: string },
  b: { readonly name: string; readonly city: string },
): number {
  return collator.compare(a.name, b.name) || collator.compare(a.city, b.city);
}

function matches(
  organization: OrganizationSummaryEntry,
  words: readonly string[],
): boolean {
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
}
