import type { ComponentProps, ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import {
  OrgPersonGrid,
  type PersonGridGroup,
} from "../../../../design-system/organisms/person-grid/org-person-grid.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { membersMessages } from "../messages/members-messages";

/**
 * Which people the grid shows and how it groups them.
 */
export type DirectoryFilter = {
  readonly scope: "members" | "all";
  readonly grouping: "status" | "none";
};

type StatusName =
  | { readonly kind: "none" }
  | { readonly kind: "named"; readonly name: string };

/**
 * The people under one heading: a status, or none when not grouped.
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
  }[];
};

export type DirectoryState = {
  readonly filter: DirectoryFilter;
  readonly list:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "loaded"; readonly groups: readonly DirectoryGroup[] };
};

type Messages = (typeof membersMessages)["de-DE"]["directory"];

type Props = {
  state: DirectoryState;
  profileHref: (memberId: string) => string;
  onFilterChange: (filter: DirectoryFilter) => void;
  onFilterReset: () => void;
};

/**
 * The people of the association as cards with their pictures, filtered
 * and grouped as the filter menu says.
 */
export function DirectoryView(props: Props): ReactElement {
  const messages = useMessages(membersMessages);
  return (
    <TemplateCollection
      header={
        <OrgPageHeader
          title={messages.directory.title}
          description={messages.directory.description}
        />
      }
      content={content(props, messages.directory, messages.common.loading)}
    />
  );
}

function content(
  props: Props,
  messages: Messages,
  loading: string,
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
          groups={list.groups.map((group) => gridGroup(group, props, messages))}
          emptyText={messages.empty}
          filter={filterMenu(props, messages)}
        />
      );
  }
}

function gridGroup(
  group: DirectoryGroup,
  props: Props,
  messages: Messages,
): PersonGridGroup {
  const heading = group.heading;
  switch (heading.kind) {
    case "none":
      return {
        id: group.id,
        people: group.people.map((person) => ({
          id: person.id,
          name: person.name,
          href: props.profileHref(person.id),
          detail: statusName(person.status, messages),
        })),
      };
    case "status":
      return {
        id: group.id,
        title: statusName(heading.status, messages),
        people: group.people.map((person) => ({
          id: person.id,
          name: person.name,
          href: props.profileHref(person.id),
        })),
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

function filterMenu(
  props: Props,
  messages: Messages,
): ComponentProps<typeof OrgPersonGrid>["filter"] {
  const filter = props.state.filter;
  return {
    label: messages.filter,
    sections: [
      {
        id: "scope",
        title: messages.show,
        selectedId: filter.scope,
        options: [
          {
            id: "members",
            label: messages.onlyMembers,
            onSelect: () =>
              props.onFilterChange({ ...filter, scope: "members" }),
          },
          {
            id: "all",
            label: messages.everyone,
            onSelect: () => props.onFilterChange({ ...filter, scope: "all" }),
          },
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
    ],
    reset: { label: messages.reset, onReset: props.onFilterReset },
  };
}
