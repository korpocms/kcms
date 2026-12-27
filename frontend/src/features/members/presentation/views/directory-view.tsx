import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { useFormat } from "../../../../core/i18n/public-api/format";
import type { HighlightRange } from "../../../../design-system/atoms/highlighted-text/atom-highlighted-text.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgListToolbar } from "../../../../design-system/organisms/list-toolbar/org-list-toolbar.tsx";
import {
  OrgPersonGrid,
  type PersonGridGroup,
  type PersonGridHighlight,
  type PersonGridMatch,
  type PersonGridPerson,
} from "../../../../design-system/organisms/person-grid/org-person-grid.tsx";
import { OrgRecordPanel } from "../../../../design-system/organisms/record-panel/org-record-panel.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { membersMessages } from "../messages/members-messages";
import type { Guesses, MemberSearchField } from "./members-view";
import {
  type FilterMenuSection,
  labelledSections,
  type SingleSectionData,
  type SortSectionData,
} from "../../../../design-system/organisms/filter-menu/org-filter-menu.tsx";
import type {
  SearchFilterFilter,
  SearchFilterResult,
} from "../../../../design-system/organisms/search-filter/org-search-filter.tsx";
import type { SearchLabels } from "../../../../core/i18n/public-api/search-labels";

/**
 * A group of people the grid can show: those who have neither left nor
 * died, those who left, or those who died.
 */
export type DirectoryScope = "members" | "left" | "died";

/**
 * Which people the grid shows, how it groups them, and how it sorts them
 * within a group. The scope stays a setting of the page; the status, the
 * grouping, and the order are part of the query (PRD 011).
 */
export type DirectoryFilter = {
  readonly scopes: readonly DirectoryScope[];
  readonly grouping: "status" | "none";
  readonly sort: "lastName" | "firstName" | "joined";
};

/**
 * The status section of the filter, without its title: the statuses with
 * how many of the scope have each, and, for a status filter the menu
 * cannot show, such as -status:Fux, one option with its text. It reads
 * and writes the query.
 */
export type StatusSection = Omit<
  Extract<FilterMenuSection, { kind: "multi" }>,
  "title"
>;

/**
 * The person whose profile is open beside the grid, if any: their ID,
 * their name while the grid shows them, and the profile to show.
 */
export type DirectoryOpenPerson =
  | { readonly kind: "none" }
  | {
      readonly kind: "person";
      readonly memberId: string;
      readonly name:
        | { readonly kind: "listed"; readonly name: string }
        | { readonly kind: "unlisted" };
      readonly profile: ReactNode;
    };

/** What the search suggests: a status to filter by. */
export type DirectorySuggestion = {
  readonly id: string;
  readonly label: string;
  readonly onSelect: () => void;
};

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
 * That a person is the signed-in member, or left or died on a day
 * YYYY-MM-DD.
 */
export type PersonMark =
  | { readonly kind: "none" }
  | { readonly kind: "own" }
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
  readonly suggestions: readonly DirectorySuggestion[];
  /** The status section once the statuses are known, else none. */
  readonly statusSections: readonly StatusSection[];
  readonly filter: DirectoryFilter;
  /** The sort menu, as the query search builds it. */
  readonly sortSection: SortSectionData;
  /** The grouping menu, as the query search builds it from gruppe:. */
  readonly groupSection: SingleSectionData;
  /** Which people the chosen scopes show, as the page describes them. */
  readonly described: DirectoryScope | "everyone" | "several";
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
        readonly groups: readonly DirectoryGroup[];
        readonly result: DirectoryResult;
      };
};

type Messages = (typeof membersMessages)["de-DE"]["directory"];

type Format = ReturnType<typeof useFormat>;

type Props = {
  state: DirectoryState;
  /** The address that opens a person's profile beside the grid. */
  personHref: (memberId: string) => string;
  open: DirectoryOpenPerson;
  onClose: () => void;
  /** Opens the profile as a page of its own. */
  onExpand: (memberId: string) => void;
  onQueryChange: (query: string) => void;
  /** The user is done typing, so a filter typed last becomes a tag. */
  onQueryCommit: () => void;
  onFilterChange: (filter: DirectoryFilter) => void;
  onFilterReset: () => void;
};

/**
 * The people of the association as cards with their pictures, found by
 * the search field, and filtered, grouped, and sorted as the filter menu
 * says. A person's card opens their profile beside the grid.
 */
export function DirectoryView(props: Props): ReactElement {
  const messages = useMessages(membersMessages);
  const format = useFormat();
  return (
    <TemplateCollection
      header={{
        title: messages.directory.title,
        description: scopeDescription(
          props.state.described,
          props.state.former,
          messages.directory,
        ),
      }}
      listToolbar={
        <OrgListToolbar
          search={{
            label: messages.directory.search,
            shortcutLabels: messages.search.shortcut,
            placeholder: messages.directory.searchExample,
            query: props.state.search.query,
            onQueryChange: props.onQueryChange,
            marks: props.state.search.marks,
            problems: props.state.search.problems,
            completions: props.state.search.completions,
            queryLabels: messages.search,
            onCommit: props.onQueryCommit,
            suggestions: {
              label: messages.search.suggestions,
              items: props.state.suggestions.map((suggestion) => ({
                ...suggestion,
                group: messages.search.filterBy(
                  messages.directory.statusSection,
                ),
              })),
            },
          }}
          filter={filter(props, messages.directory, messages.search)}
          result={result(props.state.list, messages.directory)}
        />
      }
      content={content(
        props,
        messages.directory,
        messages.common.loading,
        format,
      )}
      overlays={profilePanel(props, messages.directory)}
    />
  );
}

/** The person open in the panel, or none. */
function openId(open: Props["open"]): string | undefined {
  switch (open.kind) {
    case "none":
      return undefined;
    case "person":
      return open.memberId;
  }
}

function profilePanel(props: Props, messages: Messages): ReactNode {
  const open = props.open;
  switch (open.kind) {
    case "none":
      return null;
    case "person":
      return (
        <OrgRecordPanel
          isOpen
          title={personTitle(open.name, messages)}
          recordKey={open.memberId}
          closeLabel={messages.close}
          onClose={props.onClose}
          expand={{
            label: messages.expand,
            onExpand: () => props.onExpand(open.memberId),
          }}
        >
          {open.profile}
        </OrgRecordPanel>
      );
  }
}

// A person opened by address whom the filter hides is not listed.
function personTitle(
  name: Extract<DirectoryOpenPerson, { kind: "person" }>["name"],
  messages: Messages,
): string {
  switch (name.kind) {
    case "listed":
      return name.name;
    case "unlisted":
      return messages.title;
  }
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
          {widenedNotice(list.result, messages)}
          {guessesNotice(list.result, messages)}
          <OrgPersonGrid
            label={messages.grid}
            groups={list.groups.map((group) =>
              gridGroup(group, props, messages, format),
            )}
            emptyText={emptyText(list.result, messages)}
            selectedId={openId(props.open)}
          />
        </>
      );
  }
}

// The count of people shown, and with a search the global search.
function result(
  list: DirectoryState["list"],
  messages: Messages,
): SearchFilterResult | undefined {
  switch (list.kind) {
    case "loading":
    case "failed":
      return undefined;
    case "loaded":
      return foundResult(list.result, list.groups, messages);
  }
}

function foundResult(
  found: DirectoryResult,
  groups: readonly DirectoryGroup[],
  messages: Messages,
): SearchFilterResult | undefined {
  switch (found.kind) {
    case "invalid":
      return undefined;
    case "all": {
      const count = groups.reduce((sum, group) => sum + group.people.length, 0);
      return { text: messages.count(count), isEmpty: count === 0 };
    }
    case "found":
      return {
        text: messages.count(found.count),
        link: { label: messages.globalSearch, href: found.globalSearchHref },
        isEmpty: found.count === 0,
      };
  }
}

function widenedNotice(found: DirectoryResult, messages: Messages): ReactNode {
  switch (found.kind) {
    case "all":
    case "invalid":
      return undefined;
    case "found":
      return widened(found.shown, messages);
  }
}

function widened(shown: "scope" | "widened", messages: Messages): ReactNode {
  switch (shown) {
    case "scope":
      return undefined;
    case "widened":
      return <MolNotice tone="info" text={messages.widened} />;
  }
}

function guessesNotice(found: DirectoryResult, messages: Messages): ReactNode {
  switch (found.kind) {
    case "all":
    case "invalid":
      return undefined;
    case "found":
      return guesses(found.guesses, messages);
  }
}

function guesses(value: Guesses, messages: Messages): ReactNode {
  switch (value) {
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
        href: props.personHref(person.id),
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
    case "own":
      return {
        ...person,
        pictureBadge: {
          label: messages.own,
          glyph: glyphs.user,
          tone: "primary",
        },
      };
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
  }
}

// The filter offers those who left or died only to some users.
function scopeDescription(
  described: DirectoryState["described"],
  former: DirectoryState["former"],
  messages: Messages,
): string {
  switch (described) {
    case "members":
      return membersDescription(former, messages);
    case "left":
      return messages.describeLeft;
    case "died":
      return messages.describeDied;
    case "everyone":
      return messages.describeAll;
    case "several":
      return messages.describeSome;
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
function filter(
  props: Props,
  messages: Messages,
  labels: SearchLabels,
): SearchFilterFilter | undefined {
  const list = props.state.list;
  switch (list.kind) {
    case "loading":
    case "failed":
      return undefined;
    case "loaded":
      return filterMenu(props, list, messages, labels);
  }
}

function filterMenu(
  props: Props,
  list: Extract<DirectoryState["list"], { kind: "loaded" }>,
  messages: Messages,
  labels: SearchLabels,
): SearchFilterFilter {
  const filter = props.state.filter;
  const offered = list.scopes.map((entry) => entry.scope);
  return {
    ...labels.filter,
    sections: [
      {
        kind: "multi",
        id: "scope",
        title: messages.show,
        selectedIds: filter.scopes,
        defaultIds: ["members"],
        options: list.scopes.map((entry) => ({
          id: entry.scope,
          label: scopeLabel(entry.scope, messages),
          count: entry.count,
        })),
        onChange: (ids) =>
          props.onFilterChange({
            ...filter,
            scopes: offered.filter((scope) => ids.includes(scope)),
          }),
      },
      ...props.state.statusSections.map((section) => ({
        ...section,
        title: messages.statusSection,
      })),
      ...labelledSections(
        [props.state.groupSection, props.state.sortSection],
        { group: messages.group, sort: messages.sort },
        {
          status: messages.byStatus,
          none: messages.ungrouped,
          lastName: sortLabel("lastName", messages),
          firstName: sortLabel("firstName", messages),
          joined: sortLabel("joined", messages),
        },
        messages.custom,
      ),
    ],
    reset: { label: labels.reset, onReset: props.onFilterReset },
  };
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
