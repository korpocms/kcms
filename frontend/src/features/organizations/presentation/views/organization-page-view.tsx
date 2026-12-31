import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import { AtomColourBand } from "../../../../design-system/atoms/colour-band/atom-colour-band.tsx";
import { AtomDisclosure } from "../../../../design-system/atoms/disclosure/atom-disclosure.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import {
  type DataSectionRow,
  OrgDataSection,
} from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import type { PageHeaderProps } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import type { TitleLeading } from "../../../../design-system/organisms/page-header/org-title-leading.tsx";
import { TemplateProfile } from "../../../../design-system/templates/profile/template-profile.tsx";
import { organizationsMessages } from "../messages/organizations-messages";
import type {
  DirectoryColours,
  DirectoryUmbrella,
  MaybeText,
} from "./directory-view";

/** A text that may be missing, or a link with its text and address. */
export type MaybeLink =
  | { readonly kind: "empty" }
  | { readonly kind: "link"; readonly text: string; readonly href: string };

/**
 * Another organization as the page links to it: its type, such as
 * "KStV", its name and city, and the address of its page.
 */
export type OrganizationPageLink = {
  readonly id: string;
  readonly href: string;
  readonly type: MaybeText;
  readonly name: string;
  readonly city: string;
};

/**
 * The contact details of an organization, hidden from a user who may not
 * see them or when none are stored; place is the postal code with the
 * town, such as "53113 Bonn".
 */
export type OrganizationPageContact =
  | { readonly kind: "hidden" }
  | {
      readonly kind: "shown";
      readonly addressExtra: MaybeText;
      readonly street: MaybeText;
      readonly place: MaybeText;
      readonly phone: MaybeLink;
      readonly email: MaybeLink;
    };

/**
 * An organization as its page shows it. founded is already written as
 * the register writes dates, such as "06.12.1853"; the lyrics keep their
 * line breaks. mother and mergedInto hold one organization at most.
 */
export type OrganizationPageItem = {
  readonly name: string;
  readonly type: MaybeText;
  readonly abbreviation: MaybeText;
  readonly city: string;
  readonly umbrella: DirectoryUmbrella;
  readonly status: "active" | "suspended" | "dissolved" | "merged";
  readonly founded: MaybeText;
  readonly website: MaybeLink;
  readonly colours: DirectoryColours;
  readonly contact: OrganizationPageContact;
  readonly mother: readonly OrganizationPageLink[];
  readonly mergedInto: readonly OrganizationPageLink[];
  readonly daughters: readonly OrganizationPageLink[];
  readonly mergedFrom: readonly OrganizationPageLink[];
  readonly motto: MaybeText;
  readonly colourVerse: MaybeText;
  readonly anthem: MaybeText;
  readonly foxVerse: MaybeText;
};

/**
 * The page of an organization: loading, failed, no organization with
 * that address, or the organization.
 */
export type OrganizationPageState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "unknown" }
  | { readonly kind: "loaded"; readonly organization: OrganizationPageItem };

type Messages = (typeof organizationsMessages)["de-DE"];
type PageMessages = Messages["page"];

/**
 * The page of one organization (PRD 015): its band and name, then what
 * the register knows about it, its colours, its contact details for a
 * user who may see them, its history, and its Wahlspruch and songs, each
 * song folded until it is opened. sections are those of other features
 * and follow at the end. onBack leads to the Korporationsverzeichnis.
 */
export function OrganizationPageView(props: {
  state: OrganizationPageState;
  sections: ReactNode;
  onBack: () => void;
}): ReactElement {
  const messages = useMessages(organizationsMessages);
  return (
    <TemplateProfile
      header={header(props.state, props.onBack, messages)}
      sections={sections(props.state, props.sections, messages.page)}
    />
  );
}

// The page keeps its heading while the organization loads or failed.
function header(
  state: OrganizationPageState,
  onBack: () => void,
  messages: Messages,
): PageHeaderProps {
  const back = { label: messages.directory.title, onPress: onBack };
  switch (state.kind) {
    case "loading":
      return { title: messages.page.loading, back };
    case "failed":
      return { title: messages.directory.title, back };
    case "unknown":
      return { title: messages.page.unknownTitle, back };
    case "loaded":
      return {
        title: title(state.organization, messages.page),
        leading: leading(state.organization.colours),
        description: subtitle(state.organization, messages.page),
        badges: statusBadge(state.organization.status, messages.page),
        back,
      };
  }
}

function sections(
  state: OrganizationPageState,
  further: ReactNode,
  messages: PageMessages,
): ReactNode {
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" />;
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "unknown":
      return (
        <OrgEmptyState
          glyph={glyphs.handshake}
          title={messages.unknownTitle}
          message={messages.unknownMessage}
        />
      );
    case "loaded":
      return (
        <>
          <OrgDataSection
            title={messages.general}
            rows={general(state.organization, messages)}
          />
          <OrgDataSection
            title={messages.colours}
            rows={colourRows(state.organization.colours, messages)}
            content={colourBand(state.organization.colours, messages)}
          />
          {contact(state.organization.contact, messages)}
          {history(state.organization, messages)}
          {mottoAndSongs(state.organization, messages)}
          {further}
        </>
      );
  }
}

// The type leads the name, as in "KStV Askania-Burgundia".
function title(
  organization: OrganizationPageItem,
  messages: PageMessages,
): string {
  switch (organization.type.kind) {
    case "empty":
      return organization.name;
    case "text":
      return messages.title(organization.type.text, organization.name);
  }
}

function subtitle(
  organization: OrganizationPageItem,
  messages: PageMessages,
): string {
  switch (organization.abbreviation.kind) {
    case "empty":
      return organization.city;
    case "text":
      return messages.subtitle(
        organization.abbreviation.text,
        organization.city,
      );
  }
}

// Without colours the handshake of the register stands in for the band.
function leading(colours: DirectoryColours): TitleLeading {
  switch (colours.kind) {
    case "none":
      return { kind: "glyph", glyph: glyphs.handshake };
    case "band":
      return { kind: "band", segments: colours.parts, label: colours.text };
  }
}

// An active organization needs no badge.
function statusBadge(
  status: OrganizationPageItem["status"],
  messages: PageMessages,
): readonly { label: string; tone: BadgeToneRole }[] {
  switch (status) {
    case "active":
      return [];
    case "suspended":
      return [{ label: messages.statuses.suspended, tone: "warning" }];
    case "dissolved":
      return [{ label: messages.statuses.dissolved, tone: "neutral" }];
    case "merged":
      return [{ label: messages.statuses.merged, tone: "neutral" }];
  }
}

function general(
  organization: OrganizationPageItem,
  messages: PageMessages,
): readonly DataSectionRow[] {
  return [
    ...textRow(messages.abbreviation, organization.abbreviation),
    ...textRow(messages.type, organization.type),
    ...umbrellaRow(organization.umbrella, messages),
    { label: messages.city, value: organization.city },
    { label: messages.status, value: messages.statuses[organization.status] },
    ...textRow(messages.founded, organization.founded),
    ...websiteRow(messages.website, organization.website),
  ];
}

// The website opens in a new tab, so the page stays open.
function websiteRow(label: string, link: MaybeLink): readonly DataSectionRow[] {
  switch (link.kind) {
    case "empty":
      return [];
    case "link":
      return [
        {
          label,
          value: [{ label: link.text, href: link.href, opensInNewTab: true }],
        },
      ];
  }
}

function umbrellaRow(
  umbrella: DirectoryUmbrella,
  messages: PageMessages,
): readonly DataSectionRow[] {
  switch (umbrella.kind) {
    case "none":
      return [];
    case "named":
      return [{ label: messages.umbrella, value: umbrella.umbrella }];
    case "numbered":
      return [
        {
          label: messages.umbrella,
          value: messages.number(umbrella.umbrella, umbrella.number),
        },
      ];
  }
}

function colourRows(
  colours: DirectoryColours,
  messages: PageMessages,
): readonly DataSectionRow[] {
  switch (colours.kind) {
    case "none":
      return [];
    case "band":
      return [{ label: messages.colourText, value: colours.text }];
  }
}

function colourBand(
  colours: DirectoryColours,
  messages: PageMessages,
): ReactNode {
  switch (colours.kind) {
    case "none":
      return <AtomText text={messages.noColours} font="body" color="muted" />;
    case "band":
      return (
        <AtomColourBand
          segments={colours.parts}
          label={colours.text}
          size="l"
        />
      );
  }
}

function contact(
  details: OrganizationPageContact,
  messages: PageMessages,
): ReactNode {
  switch (details.kind) {
    case "hidden":
      return null;
    case "shown":
      return (
        <OrgDataSection
          title={messages.contact}
          rows={[
            ...textRow(messages.addressExtra, details.addressExtra),
            ...textRow(messages.street, details.street),
            ...textRow(messages.place, details.place),
            ...linkRow(messages.phone, details.phone),
            ...linkRow(messages.email, details.email),
          ]}
        />
      );
  }
}

// The section shows only with at least one related organization.
function history(
  organization: OrganizationPageItem,
  messages: PageMessages,
): ReactNode {
  const rows = [
    ...organizationsRow(messages.mother, organization.mother, messages),
    ...organizationsRow(messages.mergedInto, organization.mergedInto, messages),
    ...organizationsRow(messages.daughters, organization.daughters, messages),
    ...organizationsRow(messages.mergedFrom, organization.mergedFrom, messages),
  ];
  switch (rows.length === 0) {
    case true:
      return null;
    case false:
      return <OrgDataSection title={messages.history} rows={rows} />;
  }
}

function organizationsRow(
  label: string,
  links: readonly OrganizationPageLink[],
  messages: PageMessages,
): readonly DataSectionRow[] {
  switch (links.length === 0) {
    case true:
      return [];
    case false:
      return [
        {
          label,
          value: links.map((link) => ({
            label: messages.link(linkTitle(link, messages), link.city),
            href: link.href,
          })),
        },
      ];
  }
}

function linkTitle(link: OrganizationPageLink, messages: PageMessages): string {
  switch (link.type.kind) {
    case "empty":
      return link.name;
    case "text":
      return messages.title(link.type.text, link.name);
  }
}

// The section shows only with a Wahlspruch or at least one song.
function mottoAndSongs(
  organization: OrganizationPageItem,
  messages: PageMessages,
): ReactNode {
  const songs = [
    ...song(messages.colourVerse, organization.colourVerse),
    ...song(messages.anthem, organization.anthem),
    ...song(messages.foxVerse, organization.foxVerse),
  ];
  const rows = textRow(messages.motto, organization.motto);
  switch (rows.length + songs.length === 0) {
    case true:
      return null;
    case false:
      return (
        <OrgDataSection
          title={messages.mottoAndSongs}
          rows={rows}
          content={songContent(songs)}
        />
      );
  }
}

function song(
  label: string,
  text: MaybeText,
): readonly { label: string; text: string }[] {
  switch (text.kind) {
    case "empty":
      return [];
    case "text":
      return [{ label, text: text.text }];
  }
}

function songContent(
  songs: readonly { label: string; text: string }[],
): ReactNode {
  switch (songs.length === 0) {
    case true:
      return undefined;
    case false:
      return songs.map((entry) => (
        <AtomDisclosure
          key={entry.label}
          label={entry.label}
          appearance="detail"
        >
          <AtomText
            text={entry.text}
            font="body"
            element="p"
            keepsLineBreaks={true}
          />
        </AtomDisclosure>
      ));
  }
}

function textRow(label: string, text: MaybeText): readonly DataSectionRow[] {
  switch (text.kind) {
    case "empty":
      return [];
    case "text":
      return [{ label, value: text.text }];
  }
}

function linkRow(label: string, link: MaybeLink): readonly DataSectionRow[] {
  switch (link.kind) {
    case "empty":
      return [];
    case "link":
      return [{ label, value: [{ label: link.text, href: link.href }] }];
  }
}
