import { fn } from "storybook/test";
import type { FilterMenuSection } from "../filter-menu/org-filter-menu.tsx";
import type { SearchFilterFilter } from "./org-search-filter.tsx";

// Filters of the SearchFilter and ListToolbar stories.

const STATUSES = [
  { id: "bursch", label: "Bursch", count: 8 },
  { id: "fux", label: "Fux", count: 8 },
  { id: "ah", label: "Alter Herr", count: 11 },
];

const ALL_STATUSES = STATUSES.map((status) => status.id);

export function filter(
  sections: readonly FilterMenuSection[],
): SearchFilterFilter {
  return {
    label: "Filter",
    selectAll: "Alle auswählen",
    only: "nur",
    sections,
    reset: { label: "Filter zurücksetzen", onReset: fn() },
    tagLabels: {
      edit: (title) => `${title} ändern`,
      remove: (title) => `Filter ${title} entfernen`,
      all: "Alle",
      selected: (count) => `${count} ausgewählt`,
    },
  };
}

export const statusFilter = filter([
  {
    kind: "multi",
    id: "status",
    title: "Status",
    selectedIds: ALL_STATUSES,
    defaultIds: ALL_STATUSES,
    options: STATUSES,
    onChange: fn(),
  },
  {
    kind: "single",
    id: "sort",
    title: "Sortieren",
    selectedId: "lastName",
    options: [
      { id: "lastName", label: "Nachname", onSelect: fn() },
      { id: "firstName", label: "Vorname", onSelect: fn() },
    ],
  },
]);

export const visibilityFilter = (selectedIds: readonly string[]) =>
  filter([
    {
      kind: "multi",
      id: "visibility",
      title: "Sichtbarkeit",
      selectedIds,
      defaultIds: ["internal", "public"],
      options: [
        { id: "internal", label: "Intern" },
        { id: "public", label: "Öffentlich" },
      ],
      onChange: fn(),
    },
  ]);

const SEMESTERS = [
  { id: "ws26", label: "WS 2026/27" },
  { id: "ss26", label: "SS 2026" },
  { id: "ws25", label: "WS 2025/26" },
];

const SEMESTER_SECTION: FilterMenuSection = {
  kind: "multi",
  id: "semester",
  title: "Semester",
  selectedIds: ["ws26"],
  defaultIds: SEMESTERS.map((semester) => semester.id),
  options: SEMESTERS,
  onChange: fn(),
};

const VISIBILITY_SECTION: FilterMenuSection = {
  kind: "multi",
  id: "visibility",
  title: "Sichtbarkeit",
  selectedIds: ["public"],
  defaultIds: ["internal", "public"],
  options: [
    { id: "internal", label: "Intern" },
    { id: "public", label: "Öffentlich" },
  ],
  onChange: fn(),
};

const UPLOADER_SECTION: FilterMenuSection = {
  kind: "multi",
  id: "uploader",
  title: "Hochgeladen von",
  selectedIds: ["me", "erika"],
  defaultIds: ["me", "erika", "max"],
  options: [
    { id: "me", label: "Von mir" },
    { id: "erika", label: "Erika Mustermann" },
    { id: "max", label: "Max Mustermann" },
  ],
  onChange: fn(),
};

/** A semester filter that keeps every semester, so it shows no tag. */
export const periodFilter = filter([
  {
    ...SEMESTER_SECTION,
    selectedIds: SEMESTERS.map((semester) => semester.id),
  },
]);

/** The upload panel's event search, filtered to one semester. */
export const periodTagFilter = filter([SEMESTER_SECTION]);

/** An album filtered by visibility and uploader, grouped by person. */
export const albumTagFilter = filter([
  VISIBILITY_SECTION,
  UPLOADER_SECTION,
  {
    kind: "single",
    id: "grouping",
    title: "Gruppieren",
    selectedId: "uploader",
    options: [
      { id: "visibility", label: "Nach Sichtbarkeit", onSelect: fn() },
      { id: "uploader", label: "Nach Person", onSelect: fn() },
    ],
  },
]);
