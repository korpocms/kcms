import type { ComponentProps, ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { useFormat } from "../../../../core/i18n/public-api/format";
import { AtomFilterMenu } from "../../../../design-system/atoms/filter-menu/atom-filter-menu.tsx";
import type { HighlightRange } from "../../../../design-system/atoms/highlighted-text/atom-highlighted-text.tsx";
import { AtomLink } from "../../../../design-system/atoms/link/atom-link.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolQueryField } from "../../../../design-system/molecules/query-field/mol-query-field.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import {
  OrgPersonGrid,
  type PersonGridGroup,
  type PersonGridHighlight,
  type PersonGridMatch,
  type PersonGridPerson,
} from "../../../../design-system/organisms/person-grid/org-person-grid.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { membersMessages } from "../messages/members-messages";
import type { Guesses, MemberSearchField } from "./members-view";

/**
 * Who the grid shows: those who have neither left nor died, those who
 * left, those who died, or everyone.
 */
export type DirectoryScope = "members" | "left" | "died" | "all";

/**
 * Which people the grid shows, how it groups them, and how it sorts them
 * within a group. These stay settings of the page; the status is part of
 * the query (PRD 011).
 */
export type DirectoryFilter = {
  readonly scope: DirectoryScope;
  readonly grouping: "status" | "none";
  readonly sort: "lastName" | "firstName" | "joined";
};

/**
 * What the status menu shows for the query: every status, one status by
 * ID, or custom for a status filter the menu cannot show, such as
 * -status:Fux or status:keiner.
 */
export type DirectoryStatusChoice =
  | { readonly kind: "all" }
  | { readonly kind: "status"; readonly id: string }
  | { readonly kind: "custom" };

/**
 * The parts of a person's name, "First Last", and Biername that matched
 * the query, which are only a guess with isGuess; none while the page
 * does not search.
 */
export type PersonMatch =
  | { readonly kind: "none" }
  | {
      readonly kind: "found";
      readonly name: readonly HighlightRange[];
      readonly nickname: readonly HighlightRange[];
      readonly isGuess: boolean;
    };

/**
 * What a search shows above the grid: nothing while the query searches
 * for nothing, that the query cannot be run here while it has problems,
 * or how many people it found with the address of the same query in the
 * global search. shown is "widened" when none of the current people
 * matched and the grid shows those who left or died instead; guesses is
 * "some" when any of them is only written or sounds like the query.
 */
export type DirectoryResult =
  | { readonly kind: "all" }
  | { readonly kind: "invalid" }
  | {
      readonly kind: "found";
      readonly count: number;
      readonly globalSearchHref: string;
      readonly shown: "scope" | "widened";
      readonly guesses: Guesses;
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
 * The people under one heading: a status, whether they left or died for
 * a widened search, or none when not grouped. joined is the year of the
 * first status change.
 */
export type DirectoryGroup = {
  readonly id: string;
  readonly heading:
    | { readonly kind: "none" }
    | { readonly kind: "status"; readonly status: StatusName }
    | { readonly kind: "former"; readonly former: "left" | "died" };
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
    readonly match: PersonMatch;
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
 * What the people page shows: the search field, the page's filter, the
 * status the query chooses, and whether the filter offers those who left
 * or died. scopes are the choices the filter offers, with how many
 * people each shows.
 */
export type DirectoryState = {
  readonly search: MemberSearchField;
  readonly filter: DirectoryFilter;
  readonly status: DirectoryStatusChoice;
  readonly former: "offered" | "hidden";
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
        readonly result: DirectoryResult;
      };
};

type Messages = (typeof membersMessages)["de-DE"]["directory"];

type Format = ReturnType<typeof useFormat>;

type Props = {
  state: DirectoryState;
  profileHref: (memberId: string) => string;
  onQueryChange: (query: string) => void;
  onFilterChange: (filter: DirectoryFilter) => void;
  onStatusFilter: (
    choice: Exclude<DirectoryStatusChoice, { kind: "custom" }>,
  ) => void;
  onFilterReset: () => void;
};

/**
 * The people of the association as cards with their pictures, found by
 * the search field, and filtered, grouped, and sorted as the filter menu
 * says.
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
            props.state.former,
            messages.directory,
          )}
        />
      }
      toolbar={
        <>
          <MolQueryField
            label={messages.directory.search}
            placeholder={messages.directory.searchExample}
            query={props.state.search.query}
            onQueryChange={props.onQueryChange}
            marks={props.state.search.marks}
            hint={searchHint(props.state.search, messages.directory)}
          />
          {controls(props, messages.directory)}
        </>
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
        <>
          {resultSummary(list.result, messages)}
          <OrgPersonGrid
            label={messages.grid}
            groups={list.groups.map((group) =>
              gridGroup(group, props, messages, format),
            )}
            emptyText={emptyText(list.result, messages)}
          />
        </>
      );
  }
}

function searchHint(
  search: MemberSearchField,
  messages: Messages,
): { text: string; href: string } | undefined {
  switch (search.hint.kind) {
    case "none":
      return undefined;
    case "outside-view":
      return { text: messages.outsideViewHint, href: search.hint.href };
    case "invalid":
      return { text: messages.invalidHint, href: search.hint.href };
  }
}

// A search says how many it found, why it shows those who left or died,
// that some are guesses, and offers the global search.
function resultSummary(result: DirectoryResult, messages: Messages): ReactNode {
  switch (result.kind) {
    case "all":
    case "invalid":
      return undefined;
    case "found":
      return (
        <>
          {widenedNotice(result.shown, messages)}
          {guessesNotice(result.guesses, messages)}
          <AtomText
            text={messages.count(result.count)}
            font="body-small"
            color="muted"
            element="p"
          />
          <AtomLink
            label={messages.globalSearch}
            href={result.globalSearchHref}
          />
        </>
      );
  }
}

function widenedNotice(
  shown: "scope" | "widened",
  messages: Messages,
): ReactNode {
  switch (shown) {
    case "scope":
      return undefined;
    case "widened":
      return <MolNotice tone="info" text={messages.widened} />;
  }
}

function guessesNotice(guesses: Guesses, messages: Messages): ReactNode {
  switch (guesses) {
    case "none":
      return undefined;
    case "some":
      return <MolNotice tone="info" text={messages.guessesFound} />;
  }
}

function emptyText(result: DirectoryResult, messages: Messages): string {
  switch (result.kind) {
    case "all":
      return messages.empty;
    case "invalid":
      return messages.queryInvalid;
    case "found":
      return messages.nothingFound;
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
        match: gridMatch(person.match),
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
    case "former":
      return {
        id: group.id,
        title: formerTitle(heading.former, messages),
        people,
      };
  }
}

function formerTitle(former: "left" | "died", messages: Messages): string {
  switch (former) {
    case "left":
      return messages.scopeLeft;
    case "died":
      return messages.scopeDied;
  }
}

function gridMatch(match: PersonMatch): PersonGridMatch | undefined {
  switch (match.kind) {
    case "none":
      return undefined;
    case "found":
      return {
        name: match.name,
        nickname: match.nickname,
        isGuess: match.isGuess,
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
        case "former":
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
    case "former":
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

// The filter offers those who left or died only to some users.
function scopeDescription(
  scope: DirectoryScope,
  former: DirectoryState["former"],
  messages: Messages,
): string {
  switch (scope) {
    case "members":
      return membersDescription(former, messages);
    case "left":
      return messages.describeLeft;
    case "died":
      return messages.describeDied;
    case "all":
      return messages.describeAll;
  }
}

function membersDescription(
  former: DirectoryState["former"],
  messages: Messages,
): string {
  switch (former) {
    case "offered":
      return messages.describeMembers;
    case "hidden":
      return messages.describeCurrent;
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

// The IDs of the options that show everyone and a status filter the
// menu cannot show, which no status can have.
const ALL_STATUSES = "all";
const CUSTOM = "custom";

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
        selectedId: selectedStatus(props.state.status),
        options: [
          {
            id: ALL_STATUSES,
            label: messages.allStatuses,
            onSelect: () => props.onStatusFilter({ kind: "all" }),
          },
          ...list.statuses.map((status) => ({
            id: status.id,
            label: messages.scopeOption(status.name, status.count),
            onSelect: () =>
              props.onStatusFilter({ kind: "status", id: status.id }),
          })),
          ...customStatusOption(props.state.status, messages),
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

function selectedStatus(status: DirectoryStatusChoice): string {
  switch (status.kind) {
    case "all":
      return ALL_STATUSES;
    case "status":
      return status.id;
    case "custom":
      return CUSTOM;
  }
}

/**
 * The option the status menu shows while the query holds a status filter
 * it cannot show; choosing it changes nothing.
 */
function customStatusOption(
  status: DirectoryStatusChoice,
  messages: Messages,
): readonly { id: string; label: string; onSelect: () => void }[] {
  switch (status.kind) {
    case "all":
    case "status":
      return [];
    case "custom":
      return [{ id: CUSTOM, label: messages.custom, onSelect: noop }];
  }
}

function noop(): void {}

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
