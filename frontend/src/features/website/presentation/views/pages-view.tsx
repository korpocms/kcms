import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { useFormat } from "../../../../core/i18n/public-api/format";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomBadge } from "../../../../design-system/atoms/badge/atom-badge.tsx";
import { AtomLink } from "../../../../design-system/atoms/link/atom-link.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgDataTable } from "../../../../design-system/organisms/data-table/org-data-table.tsx";
import type { DataTableState } from "../../../../design-system/organisms/data-table/state/data-table-state.ts";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { websiteMessages } from "../messages/website-messages";
import { textError } from "./block-field";
import type { FieldError } from "./editor-field";
import { type PageStatus, pageBadges } from "./page-badges";
import { type SlugError, slugErrorText } from "./slug-error";

/** A page in the list. */
export type PageRow = {
  readonly id: string;
  readonly title: string;
  /** The path of the page, such as /haus. */
  readonly address: string;
  readonly place: "homepage" | "page";
  readonly status: PageStatus;
  readonly savedAt: Date;
};

/** The dialog that creates a page. */
export type CreateForm = {
  readonly title: string;
  readonly titleError: FieldError;
  readonly slug: string;
  readonly slugError: SlugError;
  readonly notice: "none" | "failed";
  readonly saveState: ButtonState;
};

/** Opens what belongs to the whole site. */
export type SiteLinks =
  | { readonly kind: "hidden" }
  | {
      readonly kind: "shown";
      readonly onNavigation: () => void;
      readonly onSettings: () => void;
    };

/** What the page list shows. */
export type PagesState = {
  readonly list:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "empty" }
    | { readonly kind: "loaded"; readonly pages: readonly PageRow[] };
  readonly create:
    | { readonly kind: "closed" }
    | { readonly kind: "open"; readonly form: CreateForm };
};

const COLUMNS = {
  title: "title",
  status: "status",
  address: "address",
  savedAt: "savedAt",
} as const;

/** The most characters of a title. */
const MAX_TITLE_LENGTH = 200;

type Messages = (typeof websiteMessages)["de-DE"];

/**
 * The public pages with their status, and the dialog that creates one.
 * site leads to the navigation and the settings, for those who may
 * change them.
 */
export function PagesView(props: {
  state: PagesState;
  pageHref: (pageId: string) => string;
  site: SiteLinks;
  onCreateOpen: () => void;
  onCreateClose: () => void;
  onTitleChange: (title: string) => void;
  onSlugChange: (slug: string) => void;
  onCreate: () => void;
}): ReactElement {
  const messages = useMessages(websiteMessages);
  return (
    <TemplateCollection
      header={{
        title: messages.list.title,
        description: messages.list.description,
        secondaryActions: siteActions(props.site, messages),
        primaryAction: {
          label: messages.list.create,
          onPress: props.onCreateOpen,
        },
      }}
      content={
        <PageTable
          list={props.state.list}
          pageHref={props.pageHref}
          onCreateOpen={props.onCreateOpen}
        />
      }
      overlays={<CreateDialog {...props} create={props.state.create} />}
    />
  );
}

function PageTable(props: {
  list: PagesState["list"];
  pageHref: (pageId: string) => string;
  onCreateOpen: () => void;
}): ReactElement {
  const messages = useMessages(websiteMessages);
  const format = useFormat();
  const table = (state: DataTableState, pages: readonly PageRow[]) => (
    <OrgDataTable
      label={messages.list.title}
      columns={[
        { id: COLUMNS.title, label: messages.list.columns.title },
        { id: COLUMNS.status, label: messages.list.columns.status },
        { id: COLUMNS.address, label: messages.list.columns.address },
        { id: COLUMNS.savedAt, label: messages.list.columns.savedAt },
      ]}
      rows={pages.map((page) => ({
        id: page.id,
        cells: [
          <AtomLink
            key={COLUMNS.title}
            label={page.title}
            href={props.pageHref(page.id)}
          />,
          pageBadges(page.status, page.place, messages).map((badge) => (
            <AtomBadge key={badge.label} {...badge} />
          )),
          <AtomText key={COLUMNS.address} text={page.address} font="body" />,
          <AtomText
            key={COLUMNS.savedAt}
            text={format.dateTime(page.savedAt, "short")}
            font="body"
          />,
        ],
      }))}
      state={state}
      loadingLabel={messages.list.loading}
      empty={
        <OrgEmptyState
          glyph={glyphs.globe}
          title={messages.list.empty}
          message={messages.list.emptyMessage}
          action={{ label: messages.list.create, onPress: props.onCreateOpen }}
        />
      }
    />
  );
  switch (props.list.kind) {
    case "loading":
      return table("loading", []);
    case "failed":
      return <MolNotice tone="danger" text={messages.list.failed} />;
    case "loaded":
      return table("loaded", props.list.pages);
    case "empty":
      return table("empty", []);
  }
}

function CreateDialog(props: {
  create: PagesState["create"];
  onCreateClose: () => void;
  onTitleChange: (title: string) => void;
  onSlugChange: (slug: string) => void;
  onCreate: () => void;
}): ReactElement | null {
  const messages = useMessages(websiteMessages);
  switch (props.create.kind) {
    case "closed":
      return null;
    case "open": {
      const form = props.create.form;
      return (
        <OrgEditDialog
          isOpen
          title={messages.create.title}
          description={messages.create.description}
          notice={createNotice(form.notice, messages)}
          fields={
            <>
              <MolTextField
                label={messages.create.name}
                value={form.title}
                error={titleErrorText(form.titleError, messages)}
                isRequired
                onChange={props.onTitleChange}
              />
              <MolTextField
                label={messages.create.slug}
                value={form.slug}
                hint={messages.create.slugHint(form.slug)}
                error={slugErrorText(form.slugError, messages)}
                isRequired
                autoComplete="off"
                onChange={props.onSlugChange}
              />
            </>
          }
          submitLabel={messages.create.submit}
          cancelLabel={messages.create.cancel}
          submitState={form.saveState}
          onSubmit={props.onCreate}
          onClose={props.onCreateClose}
        />
      );
    }
  }
}

function createNotice(
  notice: CreateForm["notice"],
  messages: Messages,
): ReactElement | undefined {
  switch (notice) {
    case "none":
      return undefined;
    case "failed":
      return <MolNotice tone="danger" text={messages.create.failed} />;
  }
}

/** What is wrong with the title of a page, or undefined. */
export function titleErrorText(
  error: FieldError,
  messages: Messages,
): string | undefined {
  return textError(error, MAX_TITLE_LENGTH, messages);
}

function siteActions(
  site: SiteLinks,
  messages: Messages,
): readonly { readonly label: string; readonly onPress: () => void }[] {
  switch (site.kind) {
    case "hidden":
      return [];
    case "shown":
      return [
        { label: messages.list.navigation, onPress: site.onNavigation },
        { label: messages.list.settings, onPress: site.onSettings },
      ];
  }
}
