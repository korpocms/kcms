import type { ComponentProps, ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { useFormat } from "../../../../core/i18n/public-api/format";
import { AtomFilterMenu } from "../../../../design-system/atoms/filter-menu/atom-filter-menu.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import {
  OrgPersonGrid,
  type PersonGridGroup,
  type PersonGridHighlight,
  type PersonGridPerson,
} from "../../../../design-system/organisms/person-grid/org-person-grid.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { membersMessages } from "../messages/members-messages";

/**
 * Who the grid shows: those who have neither left nor died, those who
 * left, those who died, or everyone.
 */
export type DirectoryScope = "members" | "left" | "died" | "all";

/**
 * Which people the grid shows, how it groups them, and how it sorts them
 * within a group.
 */
export type DirectoryFilter = {
  readonly scope: DirectoryScope;
  /** One status only, or every person whatever their status. */
  readonly status:
    | { readonly kind: "all" }
    | { readonly kind: "one"; readonly id: string };
  readonly grouping: "status" | "none";
  readonly sort: "lastName" | "firstName" | "joined";
};

type StatusName =
  | { readonly kind: "none" }
  | { readonly kind: "named"; readonly name: string };

/**
 * That a person left or died, on a day YYYY-MM-DD.
 */
export type PersonMark =
  | { readonly kind: "none" }
  | { readonly kind: "left"; readonly on: string }
  | { readonly kind: "died"; readonly on: string };

/**
 * The people under one heading: a status, or none when not grouped.
 * joined is the year of the first status change.
 */
export type DirectoryGroup = {
  readonly id: string;
  readonly heading:
    | { readonly kind: "none" }
    | { readonly kind: "status"; readonly status: StatusName };
  readonly people: readonly {
    readonly id: string;
    readonly name: string;
    readonly status: StatusName;
    readonly joined:
      | { readonly kind: "unknown" }
      | { readonly kind: "year"; readonly year: string };
    readonly mark: PersonMark;
    readonly nickname: MaybeText;
    /** The photo as a data URL. */
    readonly picture: MaybeText;
    /** The Chargen held in the current semester. */
    readonly chargen: readonly string[];
    readonly birthday: Birthday;
  }[];
};

/**
 * A birthday within the coming week: today, on a later day YYYY-MM-DD,
 * or none.
 */
export type Birthday =
  | { readonly kind: "none" }
  | { readonly kind: "today" }
  | { readonly kind: "on"; readonly day: string };

/**
 * A text that may be missing.
 */
export type MaybeText =
  | { readonly kind: "empty" }
  | { readonly kind: "text"; readonly text: string };

/**
 * What the people page shows. scopes are the choices the filter offers,
 * with how many people each shows.
 */
export type DirectoryState = {
  readonly filter: DirectoryFilter;
  readonly list:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | {
        readonly kind: "loaded";
        readonly scopes: readonly {
          readonly scope: DirectoryScope;
          readonly count: number;
        }[];
        /** The statuses the filter offers, with how many of the scope have each. */
        readonly statuses: readonly {
          readonly id: string;
          readonly name: string;
          readonly count: number;
        }[];
        readonly groups: readonly DirectoryGroup[];
      };
};

type Messages = (typeof membersMessages)["de-DE"]["directory"];

type Format = ReturnType<typeof useFormat>;

type Props = {
  state: DirectoryState;
  profileHref: (memberId: string) => string;
  onFilterChange: (filter: DirectoryFilter) => void;
  onFilterReset: () => void;
};

/**
 * The people of the association as cards with their pictures, filtered,
 * grouped, and sorted as the filter menu says.
 */
export function DirectoryView(props: Props): ReactElement {
  const messages = useMessages(membersMessages);
  const format = useFormat();
  return (
    <TemplateCollection
      header={
        <OrgPageHeader
          title={messages.directory.title}
          description={scopeDescription(
            props.state.filter.scope,
            messages.directory,
          )}
          controls={controls(props, messages.directory)}
        />
      }
      content={content(
        props,
        messages.directory,
        messages.common.loading,
        format,
      )}
    />
  );
}

function content(
  props: Props,
  messages: Messages,
  loading: string,
  format: Format,
): ReactElement {
  const list = props.state.list;
  switch (list.kind) {
    case "loading":
      return (
        <OrgPersonGrid
          label={messages.grid}
          groups={[]}
          emptyText={messages.empty}
          loadingLabel={loading}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "loaded":
      return (
        <OrgPersonGrid
          label={messages.grid}
          groups={list.groups.map((group) =>
            gridGroup(group, props, messages, format),
          )}
          emptyText={messages.empty}
        />
      );
  }
}

function gridGroup(
  group: DirectoryGroup,
  props: Props,
  messages: Messages,
  format: Format,
): PersonGridGroup {
  const heading = group.heading;
  const people = group.people.map((person) =>
    withBadge(
      {
        id: person.id,
        name: person.name,
        nickname: maybe(person.nickname),
        pictureUrl: maybe(person.picture),
        href: props.profileHref(person.id),
        detail: detail(person, heading.kind, props.state.filter, messages),
        highlights: highlights(person, messages, format),
      },
      person.mark,
      messages,
      format,
    ),
  );
  switch (heading.kind) {
    case "none":
      return { id: group.id, people };
    case "status":
      return {
        id: group.id,
        title: statusName(heading.status, messages),
        people,
      };
  }
}

// Ungrouped cards name the status, sorted by entry they name the year.
function detail(
  person: DirectoryGroup["people"][number],
  grouping: DirectoryGroup["heading"]["kind"],
  filter: DirectoryFilter,
  messages: Messages,
): string {
  const status = statusName(person.status, messages);
  switch (filter.sort) {
    case "joined":
      return joinedText(person.joined, status, grouping, messages);
    case "lastName":
    case "firstName":
      switch (grouping) {
        case "none":
          return status;
        case "status":
          return "";
      }
  }
}

function joinedText(
  joined: DirectoryGroup["people"][number]["joined"],
  status: string,
  grouping: DirectoryGroup["heading"]["kind"],
  messages: Messages,
): string {
  const since = joinedSince(joined, messages);
  switch (grouping) {
    case "none":
      return `${status} · ${since}`;
    case "status":
      return since;
  }
}

function joinedSince(
  joined: DirectoryGroup["people"][number]["joined"],
  messages: Messages,
): string {
  switch (joined.kind) {
    case "unknown":
      return messages.joinedUnknown;
    case "year":
      return messages.joinedIn(joined.year);
  }
}

function highlights(
  person: DirectoryGroup["people"][number],
  messages: Messages,
  format: Format,
): readonly PersonGridHighlight[] {
  const chargen = person.chargen.map((name) => ({
    id: `charge-${name}`,
    glyph: glyphs.star,
    glyphLabel: messages.charge,
    tone: "primary" as const,
    text: name,
  }));
  const birthday = person.birthday;
  switch (birthday.kind) {
    case "none":
      return chargen;
    case "today":
      return [
        ...chargen,
        {
          id: "birthday",
          glyph: glyphs.cake,
          glyphLabel: messages.birthday,
          tone: "warning",
          text: messages.birthdayToday,
        },
      ];
    case "on":
      return [
        ...chargen,
        {
          id: "birthday",
          glyph: glyphs.cake,
          glyphLabel: messages.birthday,
          tone: "warning",
          text: format.date(day(birthday.day), "weekday"),
        },
      ];
  }
}

function maybe(value: MaybeText): string | undefined {
  switch (value.kind) {
    case "empty":
      return undefined;
    case "text":
      return value.text;
  }
}

function withBadge(
  person: PersonGridPerson,
  mark: PersonMark,
  messages: Messages,
  format: Format,
): PersonGridPerson {
  switch (mark.kind) {
    case "none":
      return person;
    case "left":
      return {
        ...person,
        badge: {
          label: messages.leftOn(format.date(day(mark.on), "short")),
          tone: "warning",
        },
      };
    case "died":
      return {
        ...person,
        badge: {
          label: messages.diedOn(format.date(day(mark.on), "short")),
          tone: "neutral",
        },
      };
  }
}

function statusName(status: StatusName, messages: Messages): string {
  switch (status.kind) {
    case "none":
      return messages.noStatus;
    case "named":
      return status.name;
  }
}

function scopeLabel(scope: DirectoryScope, messages: Messages): string {
  switch (scope) {
    case "members":
      return messages.scopeMembers;
    case "left":
      return messages.scopeLeft;
    case "died":
      return messages.scopeDied;
    case "all":
      return messages.scopeAll;
  }
}

function scopeDescription(scope: DirectoryScope, messages: Messages): string {
  switch (scope) {
    case "members":
      return messages.describeMembers;
    case "left":
      return messages.describeLeft;
    case "died":
      return messages.describeDied;
    case "all":
      return messages.describeAll;
  }
}

// The filter waits for the counts of its scopes.
function controls(props: Props, messages: Messages): ReactNode {
  const list = props.state.list;
  switch (list.kind) {
    case "loading":
    case "failed":
      return undefined;
    case "loaded":
      return <AtomFilterMenu {...filterMenu(props, list, messages)} />;
  }
}

// The ID of the option that shows everyone, which no status can have.
const ALL_STATUSES = "all";

function filterMenu(
  props: Props,
  list: Extract<DirectoryState["list"], { kind: "loaded" }>,
  messages: Messages,
): ComponentProps<typeof AtomFilterMenu> {
  const filter = props.state.filter;
  const scopes = list.scopes;
  const sorts = ["lastName", "firstName", "joined"] as const;
  return {
    label: messages.filter,
    sections: [
      {
        id: "scope",
        title: messages.show,
        selectedId: filter.scope,
        options: scopes.map((entry) => ({
          id: entry.scope,
          label: messages.scopeOption(
            scopeLabel(entry.scope, messages),
            entry.count,
          ),
          onSelect: () =>
            props.onFilterChange({ ...filter, scope: entry.scope }),
        })),
      },
      {
        id: "status",
        title: messages.statusSection,
        selectedId: selectedStatus(filter.status),
        options: [
          {
            id: ALL_STATUSES,
            label: messages.allStatuses,
            onSelect: () =>
              props.onFilterChange({ ...filter, status: { kind: "all" } }),
          },
          ...list.statuses.map((status) => ({
            id: status.id,
            label: messages.scopeOption(status.name, status.count),
            onSelect: () =>
              props.onFilterChange({
                ...filter,
                status: { kind: "one", id: status.id },
              }),
          })),
        ],
      },
      {
        id: "grouping",
        title: messages.group,
        selectedId: filter.grouping,
        options: [
          {
            id: "status",
            label: messages.byStatus,
            onSelect: () =>
              props.onFilterChange({ ...filter, grouping: "status" }),
          },
          {
            id: "none",
            label: messages.ungrouped,
            onSelect: () =>
              props.onFilterChange({ ...filter, grouping: "none" }),
          },
        ],
      },
      {
        id: "sort",
        title: messages.sort,
        selectedId: filter.sort,
        options: sorts.map((sort) => ({
          id: sort,
          label: sortLabel(sort, messages),
          onSelect: () => props.onFilterChange({ ...filter, sort }),
        })),
      },
    ],
    reset: { label: messages.reset, onReset: props.onFilterReset },
  };
}

function selectedStatus(status: DirectoryFilter["status"]): string {
  switch (status.kind) {
    case "all":
      return ALL_STATUSES;
    case "one":
      return status.id;
  }
}

function sortLabel(sort: DirectoryFilter["sort"], messages: Messages): string {
  switch (sort) {
    case "lastName":
      return messages.byLastName;
    case "firstName":
      return messages.byFirstName;
    case "joined":
      return messages.byJoined;
  }
}

function day(date: string): Date {
  return new Date(`${date}T00:00`);
}
