import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import {
  type CoverGridCard,
  OrgCoverGrid,
} from "../../../../design-system/organisms/cover-grid/org-cover-grid.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgListToolbar } from "../../../../design-system/organisms/list-toolbar/org-list-toolbar.tsx";
import type { SearchFilterResult } from "../../../../design-system/organisms/search-filter/org-search-filter.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { organizationsMessages } from "../messages/organizations-messages";

/**
 * An organization's colours as a band: its parts from top to bottom, each
 * with its height in units and its drawing colour, null where the colour
 * has none, and the colours as text; or none without colours.
 */
export type DirectoryColours =
  | { readonly kind: "none" }
  | {
      readonly kind: "band";
      readonly parts: readonly {
        readonly units: number;
        readonly colour: string | null;
      }[];
      readonly text: string;
    };

/** A text that may be missing. */
export type MaybeText =
  | { readonly kind: "empty" }
  | { readonly kind: "text"; readonly text: string };

/**
 * An organization's Dachverband, such as "KV", with its number there if
 * known, or none.
 */
export type DirectoryUmbrella =
  | { readonly kind: "none" }
  | { readonly kind: "named"; readonly umbrella: string }
  | {
      readonly kind: "numbered";
      readonly umbrella: string;
      readonly number: string;
    };

/**
 * An organization in the directory: its name with its type, such as
 * "KStV", its Kürzel, its Dachverband, whether it is aktiv or vertagt,
 * the address of its page, and its colours.
 */
export type DirectoryOrganization = {
  readonly id: string;
  readonly href: string;
  readonly name: string;
  readonly type: MaybeText;
  readonly abbreviation: MaybeText;
  readonly umbrella: DirectoryUmbrella;
  readonly status: "active" | "suspended";
  readonly colours: DirectoryColours;
};

/** The organizations of one city, by name. */
export type DirectoryTown = {
  readonly city: string;
  readonly organizations: readonly DirectoryOrganization[];
};

/**
 * What the directory shows: the search's text, and the towns with the
 * organizations the search lets through, by city, with how many there
 * are; none at all, or none matching the search.
 */
export type DirectoryState = {
  readonly query: string;
  readonly list:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "empty" }
    | { readonly kind: "noMatch" }
    | {
        readonly kind: "loaded";
        readonly towns: readonly DirectoryTown[];
        readonly count: number;
      };
};

type Messages = (typeof organizationsMessages)["de-DE"]["directory"];

type Props = {
  state: DirectoryState;
  onQueryChange: (query: string) => void;
};

/**
 * The Korporationsverzeichnis: the active and suspended organizations as
 * cards with their colour bands, grouped by city, and a search by name,
 * Kürzel, type, and city. A card opens the organization's page.
 */
export function DirectoryView(props: Props): ReactElement {
  const messages = useMessages(organizationsMessages);
  return (
    <TemplateCollection
      header={{
        title: messages.directory.title,
        description: messages.directory.description,
      }}
      listToolbar={
        <OrgListToolbar
          search={{
            label: messages.directory.search,
            shortcutLabels: messages.search.shortcut,
            placeholder: messages.directory.searchExample,
            query: props.state.query,
            onQueryChange: props.onQueryChange,
          }}
          result={result(props.state.list, messages.directory)}
        />
      }
      content={content(props.state.list, messages.directory)}
    />
  );
}

function content(list: DirectoryState["list"], messages: Messages): ReactNode {
  switch (list.kind) {
    case "loading":
      return (
        <OrgCoverGrid
          label={messages.label}
          groups={[]}
          loadingLabel={messages.loading}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "empty":
      return (
        <OrgEmptyState
          glyph={glyphs.handshake}
          title={messages.emptyTitle}
          message={messages.emptyMessage}
        />
      );
    case "noMatch":
      return undefined;
    case "loaded":
      return (
        <OrgCoverGrid
          label={messages.label}
          groups={list.towns.map((town) => ({
            id: town.city,
            title: town.city,
            cards: town.organizations.map((organization) =>
              card(organization, messages),
            ),
          }))}
        />
      );
  }
}

// How many organizations the search lets through; none says so.
function result(
  list: DirectoryState["list"],
  messages: Messages,
): SearchFilterResult | undefined {
  switch (list.kind) {
    case "loading":
    case "failed":
    case "empty":
      return undefined;
    case "noMatch":
      return { text: messages.noMatch, isEmpty: true };
    case "loaded":
      return { text: messages.count(list.count) };
  }
}

function card(
  organization: DirectoryOrganization,
  messages: Messages,
): CoverGridCard {
  return {
    id: organization.id,
    title: title(organization),
    href: organization.href,
    cover: cover(organization.colours, messages),
    details: [
      ...texts(organization.abbreviation),
      ...umbrella(organization.umbrella, messages),
      ...status(organization.status, messages),
    ],
  };
}

// The type leads the name, as in "KStV Zollern".
function title(organization: DirectoryOrganization): string {
  switch (organization.type.kind) {
    case "empty":
      return organization.name;
    case "text":
      return `${organization.type.text} ${organization.name}`;
  }
}

function texts(text: MaybeText): readonly string[] {
  switch (text.kind) {
    case "empty":
      return [];
    case "text":
      return [text.text];
  }
}

function umbrella(
  value: DirectoryUmbrella,
  messages: Messages,
): readonly string[] {
  switch (value.kind) {
    case "none":
      return [];
    case "named":
      return [value.umbrella];
    case "numbered":
      return [messages.number(value.umbrella, value.number)];
  }
}

function status(
  value: DirectoryOrganization["status"],
  messages: Messages,
): readonly string[] {
  switch (value) {
    case "active":
      return [];
    case "suspended":
      return [messages.suspended];
  }
}

// Without colours the cover stays empty, as a band without parts.
function cover(
  colours: DirectoryColours,
  messages: Messages,
): CoverGridCard["cover"] {
  switch (colours.kind) {
    case "none":
      return { kind: "band", segments: [], label: messages.noColours };
    case "band":
      return { kind: "band", segments: colours.parts, label: colours.text };
  }
}
