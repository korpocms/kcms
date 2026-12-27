import { SORT_FIELDS } from "./catalogue";
import type {
  Criteria,
  CriteriaDateField,
  CriteriaFilterName,
  DateBasis,
  FilterKeyword,
  Kind,
  ParsedQuery,
} from "./model";

/** charge: and office: choose the kind; in the criteria they are position:. */
function filterName(
  keyword: Exclude<FilterKeyword, "period" | "photos">,
): CriteriaFilterName {
  return keyword === "charge" || keyword === "office" ? "position" : keyword;
}

/** The date a kind compares: a file's upload, else the semester start. */
function dateField(basis: DateBasis, kind: Kind): CriteriaDateField {
  switch (basis) {
    case "date":
      return kind === "file" ? "uploaded" : "start";
    case "changed":
      return "changed";
    case "end":
      return "end";
  }
}

/**
 * The criteria to send for one kind (ADR 042): one per OR group that
 * searches the kind, with canonical English filter names and dates as
 * inclusive ranges of the kind's date, and the sort unless it is local.
 * Empty when the query does not search the kind.
 */
export function criteriaFor(query: ParsedQuery, kind: Kind): Criteria[] {
  const sort = query.sort;
  const sorted =
    sort !== undefined &&
    SORT_FIELDS.some(
      (field) =>
        field.value === sort.field &&
        field.kinds.includes(kind) &&
        field.local !== true,
    );
  return query.groups
    .filter((group) => group.kinds.includes(kind))
    .map((group) => ({
      words: [...group.words],
      phrases: [...group.phrases],
      excluded: [...group.excluded],
      // zeitraum: is read as the end dates it stands for, never a filter;
      // fotos: only narrows albums, which the page filters itself.
      filters: group.filters.flatMap((filter) =>
        filter.keyword === "period" || filter.keyword === "photos"
          ? []
          : [
              {
                name: filterName(filter.keyword),
                values: [...filter.values],
                negated: filter.negated,
              },
            ],
      ),
      dates: group.dates.map((date) => ({
        field: dateField(date.basis, kind),
        ...(date.from === undefined ? {} : { from: date.from }),
        ...(date.to === undefined ? {} : { to: date.to }),
      })),
      ...(sorted
        ? { sort: { field: sort.field, direction: sort.direction } }
        : {}),
    }));
}
