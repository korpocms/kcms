import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomColourBand } from "../../../../design-system/atoms/colour-band/atom-colour-band.tsx";
import type { MenuAction } from "../../../../design-system/atoms/menu/atom-menu.tsx";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import type { TableColumn } from "../../../../design-system/atoms/table/atom-table.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolFieldGroup } from "../../../../design-system/molecules/field-group/mol-field-group.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolRadioGroup } from "../../../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { MolSearchSelect } from "../../../../design-system/molecules/search-select/mol-search-select.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import {
  type DataSectionRow,
  OrgDataSection,
} from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgDataTable } from "../../../../design-system/organisms/data-table/org-data-table.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import type { FilterMenuSection } from "../../../../design-system/organisms/filter-menu/org-filter-menu.tsx";
import { OrgListToolbar } from "../../../../design-system/organisms/list-toolbar/org-list-toolbar.tsx";
import type { TitleLeading } from "../../../../design-system/organisms/page-header/org-title-leading.tsx";
import {
  OrgRecordPanel,
  type RecordPanelMenu,
} from "../../../../design-system/organisms/record-panel/org-record-panel.tsx";
import type { SearchFilterFilter } from "../../../../design-system/organisms/search-filter/org-search-filter.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { organizationsMessages } from "../messages/organizations-messages";
import { type ImportProps, ImportView } from "./import-view";
import type {
  DirectoryColours,
  DirectoryUmbrella,
  MaybeText,
} from "./directory-view";
import type { MaybeLink, OrganizationPageLink } from "./organization-page-view";

/** Whether an organization is aktiv, vertagt, aufgelöst, or fusioniert. */
export type ManageStatus = "active" | "suspended" | "dissolved" | "merged";

/** Every status, in the order the editor offers them. */
const STATUSES: readonly ManageStatus[] = [
  "active",
  "suspended",
  "dissolved",
  "merged",
];

/**
 * A filter section of the list as the page keeps it, with its options
 * but without its title and labels.
 */
export type ManageFilterSection<Option> = Omit<
  Extract<FilterMenuSection, { kind: "multi" }>,
  "title" | "options"
> & { readonly options: readonly Option[] };

/**
 * An option of the filter by type or Dachverband: a value in use, or
 * none for the organizations without a value.
 */
export type ManageFieldOption =
  | { readonly id: string; readonly kind: "named"; readonly label: string }
  | { readonly id: string; readonly kind: "none" };

/** The list's filter: by type, by Dachverband, and by status. */
export type ManageFilter = {
  readonly type: ManageFilterSection<ManageFieldOption>;
  readonly umbrella: ManageFilterSection<ManageFieldOption>;
  readonly status: ManageFilterSection<{ readonly id: ManageStatus }>;
};

/**
 * An organization in the list: its band, type, name with Kürzel, city,
 * and Dachverband.
 */
export type ManageRow = {
  readonly id: string;
  readonly name: string;
  readonly abbreviation: MaybeText;
  readonly type: MaybeText;
  readonly city: string;
  readonly umbrella: DirectoryUmbrella;
  readonly colours: DirectoryColours;
};

/**
 * The list: loading, failed, empty while the register holds no
 * organization, or the organizations the search and the filter let
 * through, by name, with how many the register holds.
 */
export type ManageListState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "empty" }
  | {
      readonly kind: "loaded";
      readonly rows: readonly ManageRow[];
      readonly total: number;
    };

/**
 * The chosen organization with every field, each value perhaps missing.
 * founded is written as the register writes dates; mother and mergedInto
 * hold one organization at most.
 */
export type ManageRecord = {
  readonly id: string;
  readonly name: string;
  readonly type: MaybeText;
  readonly abbreviation: MaybeText;
  readonly city: string;
  readonly umbrella: DirectoryUmbrella;
  readonly status: ManageStatus;
  readonly founded: MaybeText;
  readonly website: MaybeLink;
  readonly mother: readonly OrganizationPageLink[];
  readonly mergedInto: readonly OrganizationPageLink[];
  readonly colours: DirectoryColours;
  readonly contact: {
    readonly addressExtra: MaybeText;
    readonly street: MaybeText;
    readonly postalCode: MaybeText;
    readonly locality: MaybeText;
    readonly phone: MaybeText;
    readonly email: MaybeText;
  };
  readonly motto: MaybeText;
  readonly colourVerse: MaybeText;
  readonly anthem: MaybeText;
  readonly foxVerse: MaybeText;
};

/**
 * The record panel: closed while nothing is chosen, loading, failed, the
 * chosen organization is gone, or its record.
 */
export type ManageDetailState =
  | { readonly kind: "none" }
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "gone" }
  | { readonly kind: "loaded"; readonly record: ManageRecord };

/**
 * Every field of an organization as the editor holds it: its texts as
 * typed, the founding date as day, month, and year, and the IDs of its
 * mother and of the organization it merged into, null for none.
 */
export type OrganizationForm = {
  readonly name: string;
  readonly abbreviation: string;
  readonly type: string;
  readonly city: string;
  readonly umbrella: string;
  readonly umbrellaNumber: string;
  readonly status: ManageStatus;
  readonly foundedDay: string;
  readonly foundedMonth: string;
  readonly foundedYear: string;
  readonly website: string;
  readonly motherId: string | null;
  readonly mergedIntoId: string | null;
  readonly addressExtra: string;
  readonly street: string;
  readonly postalCode: string;
  readonly locality: string;
  readonly phone: string;
  readonly email: string;
  readonly motto: string;
  readonly colourVerse: string;
  readonly anthem: string;
  readonly foxVerse: string;
};

/** The fields of the form that hold typed text. */
export type FormTextField = {
  [Field in keyof OrganizationForm]: OrganizationForm[Field] extends string
    ? Field
    : never;
}[keyof OrganizationForm];

/**
 * What is wrong with the form before it is sent, or after the server
 * refused it: a missing name or city, a founding date without its year
 * or one that does not exist, a mother that would make the organization
 * a mother of itself, and an organization merged into that cannot be.
 */
export type FormProblems = {
  readonly name: "none" | "missing";
  readonly city: "none" | "missing";
  readonly founded: "none" | "year-missing" | "invalid";
  readonly mother: "none" | "cycle";
  readonly mergedInto: "none" | "invalid";
};

/**
 * A choice of the fields Mutterverbindung and "fusioniert in": none, or
 * an organization of the register.
 */
export type OrganizationChoice =
  | { readonly kind: "none"; readonly id: "" }
  | {
      readonly kind: "organization";
      readonly id: string;
      readonly type: MaybeText;
      readonly name: string;
      readonly city: string;
    };

/** The editor's field that picks an organization: the choice and every one. */
export type OrganizationPick = {
  readonly chosen: OrganizationChoice;
  readonly choices: readonly OrganizationChoice[];
};

/**
 * Which fields the one editor shows: the general ones of a new
 * organization, or one section of the chosen one.
 */
export type EditorSection =
  | "create"
  | "general"
  | "contact"
  | "songs"
  | "colours";

/**
 * The Perkussion as the colour editor offers it: none, one colour at
 * both ends, or a different colour at the top and the bottom.
 */
export type PercussionMode = "none" | "same" | "split";

/**
 * The colours as the editor holds them: whether the organization has
 * colours, the IDs of two to four stripes from top to bottom, of the
 * Grund, and of the Perkussion, each "" while not chosen. The Grund and
 * the Perkussion are optional; the bottom colour counts only for a split
 * Perkussion.
 */
export type ColourForm = {
  readonly hasColours: boolean;
  readonly stripeIds: readonly string[];
  readonly groundId: string;
  readonly percussion: PercussionMode;
  readonly percussionTopId: string;
  readonly percussionBottomId: string;
};

/** A colour of the colour editor not chosen yet, per stripe and Perkussion. */
export type ColourProblems = {
  readonly stripes: readonly ("none" | "missing")[];
  readonly percussionTop: "none" | "missing";
  readonly percussionBottom: "none" | "missing";
};

/** A field of the colour editor: the chosen ID, "" for none, and its problem. */
export type ColourSlot = {
  readonly id: string;
  readonly problem: "none" | "missing";
};

/**
 * A change in the colour editor: with or without colours, the colour of
 * a stripe, one stripe more or less, the Grund, the kind of Perkussion,
 * or its colours. An ID of "" chooses none.
 */
export type ColourChange =
  | { readonly kind: "has-colours"; readonly hasColours: boolean }
  | { readonly kind: "stripe"; readonly index: number; readonly id: string }
  | { readonly kind: "add-stripe" | "remove-stripe" }
  | { readonly kind: "ground"; readonly id: string }
  | { readonly kind: "percussion"; readonly mode: string }
  | {
      readonly kind: "percussion-top" | "percussion-bottom";
      readonly id: string;
    };

/** A colour of the palette to choose, with its drawing colour, null for none. */
export type ColourOption = {
  readonly id: string;
  readonly name: string;
  readonly drawing: string | null;
};

/**
 * The live preview of the colour editor: none without colours,
 * incomplete while a colour is not chosen, or the band and its text.
 */
export type ColourPreview = DirectoryColours | { readonly kind: "incomplete" };

/**
 * The colour editor: loading or failed while the palette is, or whether
 * the organization has colours, its stripes, Grund, kind of Perkussion
 * and its colours, the palette's colours to choose from, whether a stripe
 * can be added or removed, and the preview.
 */
export type ColourEditorState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "loaded";
      readonly hasColours: boolean;
      readonly stripes: readonly ColourSlot[];
      readonly groundId: string;
      readonly percussion: PercussionMode;
      readonly percussionTop: ColourSlot;
      readonly percussionBottom: ColourSlot;
      readonly options: readonly ColourOption[];
      readonly addStripe: ButtonState;
      readonly removeStripe: ButtonState;
      readonly preview: ColourPreview;
    };

/**
 * The editor of an organization: its section, the form, its problems,
 * the types and Dachverbände in use as suggestions, the organizations
 * that can be its mother or the one it merged into, without itself, and
 * on create an organization of the same name and city, which saving
 * still allows, and for the section colours the colour editor.
 */
export type ManageEditor = {
  readonly section: EditorSection;
  readonly form: OrganizationForm;
  readonly problems: FormProblems;
  readonly typeSuggestions: readonly string[];
  readonly umbrellaSuggestions: readonly string[];
  readonly mother: OrganizationPick;
  readonly mergedInto: OrganizationPick;
  readonly duplicate:
    | { readonly kind: "none" }
    | {
        readonly kind: "found";
        readonly type: MaybeText;
        readonly name: string;
        readonly city: string;
      };
  readonly colours: ColourEditorState;
};

/**
 * The popup that is open: none, the editor, or the question before the
 * chosen organization is deleted.
 */
export type ManageDialog =
  | { readonly kind: "none" }
  | ({ readonly kind: "edit" } & ManageEditor)
  | {
      readonly kind: "delete";
      readonly type: MaybeText;
      readonly name: string;
    };

/**
 * A change that went wrong and stays until the next one: the
 * organization, its mother, or the one it merged into is gone; its
 * colours no longer fit the palette; it cannot be deleted because
 * another refers to it; or the change failed.
 */
export type ManageNotice =
  | "none"
  | "gone"
  | "colours"
  | "still-referenced"
  | "failed";

/** The success toast of the last change: what it did, and a new key. */
export type ManageToast =
  | { readonly kind: "none" }
  | { readonly kind: "saved" | "deleted"; readonly key: number };

/** What the management of the register shows. */
export type ManageState = {
  readonly query: string;
  readonly filter: ManageFilter;
  readonly list: ManageListState;
  readonly selectedId: string | undefined;
  readonly detail: ManageDetailState;
  readonly dialog: ManageDialog;
  readonly notice: ManageNotice;
  readonly toast: ManageToast;
  readonly busy: ButtonState;
};

type Messages = (typeof organizationsMessages)["de-DE"];
type ManageMessages = Messages["manage"];

type Props = {
  state: ManageState;
  onQueryChange: (query: string) => void;
  onFilterReset: () => void;
  onSelect: (id: string) => void;
  onDetailClose: () => void;
  /** Opens the chosen organization's page. */
  onOpenPage: () => void;
  onCreate: () => void;
  onEdit: (section: Exclude<EditorSection, "create">) => void;
  onDelete: () => void;
  onFieldChange: (field: FormTextField, value: string) => void;
  onStatusChange: (status: string) => void;
  /** The ID of the chosen organization, "" for none, undefined for an unknown choice. */
  onMotherChange: (id: string | undefined) => void;
  /** As onMotherChange, for the organization it merged into. */
  onMergedIntoChange: (id: string | undefined) => void;
  onColourChange: (change: ColourChange) => void;
  /** Opens the palette of the colours. */
  onOpenPalette: () => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
  /** The import from a file, which the menu of the create button opens. */
  importDialog: ImportProps;
};

/**
 * The organizations of the register in a table, searchable and filtered
 * by type, Dachverband, and status, by default the active and suspended
 * ones (PRD 015). The chosen one opens beside the list with every field,
 * each section edited in the same editor that creates an organization;
 * its menu deletes it after asking. The menu of the create button leads
 * to the palette and opens the import from a file.
 */
export function ManageView(props: Props): ReactElement {
  const messages = useMessages(organizationsMessages);
  const manage = messages.manage;
  return (
    <TemplateCollection
      header={{
        title: manage.title,
        description: manage.description,
        primaryAction: {
          kind: "split",
          label: manage.create,
          onPress: props.onCreate,
          menuLabel: manage.moreActions,
          groups: [createMenu(props, manage)],
        },
      }}
      listToolbar={
        <OrgListToolbar
          search={{
            label: manage.search,
            shortcutLabels: messages.search.shortcut,
            placeholder: manage.searchExample,
            query: props.state.query,
            onQueryChange: props.onQueryChange,
          }}
          filter={filter(props, messages)}
          result={result(props.state.list, manage)}
        />
      }
      content={
        <>
          {pageNotice(props.state, manage)}
          {list(props, manage)}
        </>
      }
      overlays={
        <>
          {panel(props, messages)}
          {dialog(props, messages)}
          <ImportView {...props.importDialog} />
          <AtomToast state={toastState(props.state.toast, manage)} />
        </>
      }
    />
  );
}

// The actions related to creating an entry, one per line.
function createMenu(
  props: Props,
  messages: ManageMessages,
): readonly MenuAction[] {
  return [
    { id: "palette", label: messages.palette, onAction: props.onOpenPalette },
    {
      id: "import",
      label: messages.import,
      onAction: props.importDialog.onOpen,
    },
  ];
}

function filter(props: Props, messages: Messages): SearchFilterFilter {
  const manage = messages.manage;
  const { type, umbrella, status } = props.state.filter;
  return {
    ...messages.search.filter,
    sections: [
      {
        ...type,
        title: manage.filter.type,
        options: type.options.map((option) =>
          fieldOption(option, manage.filter.noType),
        ),
      },
      {
        ...umbrella,
        title: manage.filter.umbrella,
        options: umbrella.options.map((option) =>
          fieldOption(option, manage.filter.noUmbrella),
        ),
      },
      {
        ...status,
        title: manage.filter.status,
        options: status.options.map((option) => ({
          id: option.id,
          label: messages.page.statuses[option.id],
        })),
      },
    ],
    reset: { label: messages.search.reset, onReset: props.onFilterReset },
  };
}

function fieldOption(
  option: ManageFieldOption,
  none: string,
): { id: string; label: string } {
  switch (option.kind) {
    case "named":
      return { id: option.id, label: option.label };
    case "none":
      return { id: option.id, label: none };
  }
}

function result(
  list: ManageListState,
  messages: ManageMessages,
): { text: string; isEmpty: boolean } | undefined {
  switch (list.kind) {
    case "loading":
    case "failed":
    case "empty":
      return undefined;
    case "loaded":
      return {
        text: messages.count(list.rows.length, list.total),
        isEmpty: list.rows.length === 0,
      };
  }
}

function list(props: Props, messages: ManageMessages): ReactNode {
  const state = props.state.list;
  switch (state.kind) {
    case "loading":
      return (
        <OrgDataTable
          state="loading"
          label={messages.list}
          loadingLabel={messages.loading}
          empty={null}
          columns={columns(messages)}
          rows={[]}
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
          action={{ label: messages.create, onPress: props.onCreate }}
        />
      );
    case "loaded":
      return (
        <OrgDataTable
          state={tableState(state.rows.length)}
          label={messages.list}
          loadingLabel={messages.loading}
          empty={messages.noMatch}
          columns={columns(messages)}
          rows={state.rows.map((row) => ({
            id: row.id,
            cells: [
              band(row.colours),
              maybeText(row.type, messages),
              nameCell(row),
              row.city,
              umbrellaText(row.umbrella, messages),
            ],
          }))}
          onRowAction={props.onSelect}
        />
      );
  }
}

function tableState(rows: number): "empty" | "loaded" {
  switch (rows === 0) {
    case true:
      return "empty";
    case false:
      return "loaded";
  }
}

function columns(messages: ManageMessages): readonly TableColumn[] {
  return [
    { id: "colours", label: messages.columns.colours },
    { id: "type", label: messages.columns.type },
    { id: "name", label: messages.columns.name, isRowHeader: true },
    { id: "city", label: messages.columns.city },
    { id: "umbrella", label: messages.columns.umbrella },
  ];
}

// Without colours the cell stays empty.
function band(colours: DirectoryColours): ReactNode {
  switch (colours.kind) {
    case "none":
      return null;
    case "band":
      return (
        <AtomColourBand
          segments={colours.parts}
          label={colours.text}
          size="s"
        />
      );
  }
}

// The Kürzel stands muted below the name.
function nameCell(row: ManageRow): ReactNode {
  switch (row.abbreviation.kind) {
    case "empty":
      return <AtomText text={row.name} font="body" />;
    case "text":
      return (
        <>
          <AtomText text={row.name} font="body" element="p" />
          <AtomText
            text={row.abbreviation.text}
            font="body-small"
            color="muted"
            element="p"
          />
        </>
      );
  }
}

function umbrellaText(
  umbrella: DirectoryUmbrella,
  messages: ManageMessages,
): string {
  switch (umbrella.kind) {
    case "none":
      return "";
    case "named":
      return umbrella.umbrella;
    case "numbered":
      return messages.umbrellaNumber(umbrella.umbrella, umbrella.number);
  }
}

function panel(props: Props, messages: Messages): ReactNode {
  const manage = messages.manage;
  const detail = props.state.detail;
  const common = {
    isOpen: true,
    recordKey: recordKey(props.state.selectedId),
    closeLabel: manage.close,
    onClose: props.onDetailClose,
  };
  switch (detail.kind) {
    case "none":
      return null;
    case "loading":
      return (
        <OrgRecordPanel {...common} title={manage.record}>
          <AtomSkeleton shape="line" label={manage.loading} />
          <AtomSkeleton shape="block" />
          <AtomSkeleton shape="block" />
        </OrgRecordPanel>
      );
    case "failed":
      return (
        <OrgRecordPanel {...common} title={manage.record}>
          <MolNotice tone="danger" text={manage.loadFailed} />
        </OrgRecordPanel>
      );
    case "gone":
      return (
        <OrgRecordPanel {...common} title={manage.record}>
          <MolNotice tone="info" text={manage.unknownRecord} />
        </OrgRecordPanel>
      );
    case "loaded": {
      const record = detail.record;
      const name = title(record.type, record.name, messages);
      return (
        <OrgRecordPanel
          {...common}
          title={name}
          description={subtitle(record, messages)}
          leading={leading(record.colours)}
          expand={{ label: manage.openPage, onExpand: props.onOpenPage }}
          menu={recordMenu(name, props, manage)}
        >
          {panelNotice(props.state, manage)}
          {recordSections(record, props, messages)}
        </OrgRecordPanel>
      );
    }
  }
}

function recordMenu(
  name: string,
  props: Props,
  messages: ManageMessages,
): RecordPanelMenu {
  return {
    label: messages.actions(name),
    actions: [
      { label: messages.delete, onPress: props.onDelete, isDanger: true },
    ],
  };
}

// The Kürzel leads the city, as in "Ask-Bg · Bonn".
function subtitle(record: ManageRecord, messages: Messages): string {
  switch (record.abbreviation.kind) {
    case "empty":
      return record.city;
    case "text":
      return messages.page.subtitle(record.abbreviation.text, record.city);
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

function recordSections(
  record: ManageRecord,
  props: Props,
  messages: Messages,
): ReactNode {
  const page = messages.page;
  const manage = messages.manage;
  const contact = record.contact;
  return (
    <>
      <OrgDataSection
        title={page.colours}
        rows={colourRows(record.colours, page)}
        content={colourBand(record.colours, manage)}
        action={{ label: manage.edit, onPress: () => props.onEdit("colours") }}
      />
      <OrgDataSection
        title={page.general}
        rows={[
          textRow(page.abbreviation, record.abbreviation, manage),
          textRow(page.type, record.type, manage),
          {
            label: page.umbrella,
            value: emptyOr(umbrellaText(record.umbrella, manage), manage),
          },
          { label: page.city, value: record.city },
          { label: page.status, value: page.statuses[record.status] },
          textRow(page.founded, record.founded, manage),
          websiteRow(page.website, record.website, manage),
          linksRow(page.mother, record.mother, messages),
          linksRow(page.mergedInto, record.mergedInto, messages),
        ]}
        action={{ label: manage.edit, onPress: () => props.onEdit("general") }}
      />
      <OrgDataSection
        title={page.contact}
        rows={[
          textRow(page.addressExtra, contact.addressExtra, manage),
          textRow(manage.fields.street, contact.street, manage),
          textRow(manage.fields.postalCode, contact.postalCode, manage),
          textRow(manage.fields.locality, contact.locality, manage),
          textRow(page.phone, contact.phone, manage),
          textRow(page.email, contact.email, manage),
        ]}
        action={{ label: manage.edit, onPress: () => props.onEdit("contact") }}
      />
      <OrgDataSection
        title={page.mottoAndSongs}
        rows={[
          textRow(page.motto, record.motto, manage),
          textRow(page.colourVerse, record.colourVerse, manage),
          textRow(page.anthem, record.anthem, manage),
          textRow(page.foxVerse, record.foxVerse, manage),
        ]}
        action={{ label: manage.edit, onPress: () => props.onEdit("songs") }}
      />
    </>
  );
}

function colourRows(
  colours: DirectoryColours,
  messages: Messages["page"],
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
  messages: ManageMessages,
): ReactNode {
  switch (colours.kind) {
    case "none":
      return <AtomText text={messages.noColours} font="body" color="muted" />;
    case "band":
      return (
        <AtomColourBand
          segments={colours.parts}
          label={colours.text}
          size="m"
        />
      );
  }
}

function textRow(
  label: string,
  text: MaybeText,
  messages: ManageMessages,
): DataSectionRow {
  return { label, value: maybeText(text, messages) };
}

function maybeText(text: MaybeText, messages: ManageMessages): string {
  switch (text.kind) {
    case "empty":
      return messages.emptyValue;
    case "text":
      return text.text;
  }
}

function emptyOr(text: string, messages: ManageMessages): string {
  switch (text === "") {
    case true:
      return messages.emptyValue;
    case false:
      return text;
  }
}

// The website opens in a new tab, so the management stays open.
function websiteRow(
  label: string,
  link: MaybeLink,
  messages: ManageMessages,
): DataSectionRow {
  switch (link.kind) {
    case "empty":
      return { label, value: messages.emptyValue };
    case "link":
      return {
        label,
        value: [{ label: link.text, href: link.href, opensInNewTab: true }],
      };
  }
}

function linksRow(
  label: string,
  links: readonly OrganizationPageLink[],
  messages: Messages,
): DataSectionRow {
  switch (links.length === 0) {
    case true:
      return { label, value: messages.manage.emptyValue };
    case false:
      return {
        label,
        value: links.map((link) => ({
          label: messages.page.link(
            title(link.type, link.name, messages),
            link.city,
          ),
          href: link.href,
        })),
      };
  }
}

// The type leads the name, as in "KStV Askania-Burgundia".
function title(type: MaybeText, name: string, messages: Messages): string {
  switch (type.kind) {
    case "empty":
      return name;
    case "text":
      return messages.page.title(type.text, name);
  }
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  const manage = messages.manage;
  switch (state.dialog.kind) {
    case "none":
      return null;
    case "edit":
      return (
        <OrgEditDialog
          isOpen={true}
          title={manage.editors[state.dialog.section]}
          notice={editorNotice(state.dialog, state.notice, messages)}
          fields={editorFields(state.dialog, props, messages)}
          submitLabel={manage.save}
          cancelLabel={manage.cancel}
          submitState={state.busy}
          onSubmit={props.onDialogSubmit}
          onClose={props.onDialogClose}
        />
      );
    case "delete":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={manage.deleteTitle}
          description={manage.deleteConsequence(
            title(state.dialog.type, state.dialog.name, messages),
          )}
          confirmLabel={manage.delete}
          cancelLabel={manage.cancel}
          confirmState={state.busy}
          onConfirm={props.onDialogSubmit}
          onClose={props.onDialogClose}
        />
      );
  }
}

function editorNotice(
  editor: ManageEditor,
  notice: ManageNotice,
  messages: Messages,
): ReactNode {
  return (
    <>
      {duplicateNotice(editor.duplicate, messages)}
      {changeNotice(notice, messages.manage)}
    </>
  );
}

function duplicateNotice(
  duplicate: ManageEditor["duplicate"],
  messages: Messages,
): ReactNode {
  switch (duplicate.kind) {
    case "none":
      return null;
    case "found":
      return (
        <MolNotice
          tone="info"
          text={messages.manage.duplicate(
            title(duplicate.type, duplicate.name, messages),
            duplicate.city,
          )}
        />
      );
  }
}

function editorFields(
  editor: ManageEditor,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (editor.section) {
    case "create":
    case "general":
      return generalFields(editor, props, messages);
    case "contact":
      return contactFields(editor.form, props, messages.manage);
    case "songs":
      return songFields(editor.form, props, messages.manage);
    case "colours":
      return colourEditor(editor.colours, props, messages.manage);
  }
}

function colourEditor(
  state: ColourEditorState,
  props: Props,
  messages: ManageMessages,
): ReactNode {
  const fields = messages.colourFields;
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={fields.paletteLoading} />;
    case "failed":
      return <MolNotice tone="danger" text={fields.paletteFailed} />;
    case "loaded":
      return (
        <>
          <MolRadioGroup
            label={fields.choice}
            options={[
              { value: HAS_NO_COLOURS, label: fields.none },
              { value: HAS_COLOURS, label: fields.some },
            ]}
            value={hasColoursValue(state.hasColours)}
            onChange={(value) =>
              props.onColourChange({
                kind: "has-colours",
                hasColours: value === HAS_COLOURS,
              })
            }
          />
          {colourChoice(state, props, messages)}
        </>
      );
  }
}

/** The values of the choice between no colours and colours. */
const HAS_NO_COLOURS = "none";
const HAS_COLOURS = "colours";

function hasColoursValue(hasColours: boolean): string {
  switch (hasColours) {
    case true:
      return HAS_COLOURS;
    case false:
      return HAS_NO_COLOURS;
  }
}

function colourChoice(
  state: Extract<ColourEditorState, { kind: "loaded" }>,
  props: Props,
  messages: ManageMessages,
): ReactNode {
  const fields = messages.colourFields;
  switch (state.hasColours) {
    case false:
      return null;
    case true:
      return (
        <>
          <MolFieldGroup
            title={fields.stripes}
            fields={
              <>
                <AtomText
                  text={fields.stripesHint}
                  font="body-small"
                  color="muted"
                />
                {state.stripes.map((stripe, index) =>
                  colourField(
                    {
                      key: String(index),
                      label: fields.stripe(index + 1),
                      chosenId: stripe.id,
                      none: [],
                      error: colourError(stripe.problem, messages),
                      onChange: (chosen) =>
                        props.onColourChange({
                          kind: "stripe",
                          index,
                          id: chosen,
                        }),
                    },
                    state.options,
                  ),
                )}
                <AtomButton
                  label={fields.addStripe}
                  appearance="secondary"
                  state={state.addStripe}
                  onPress={() => props.onColourChange({ kind: "add-stripe" })}
                />
                <AtomButton
                  label={fields.removeStripe}
                  appearance="secondary"
                  state={state.removeStripe}
                  onPress={() =>
                    props.onColourChange({ kind: "remove-stripe" })
                  }
                />
              </>
            }
          />
          {colourField(
            {
              key: "ground",
              label: fields.ground,
              chosenId: state.groundId,
              none: [fields.noGround],
              error: undefined,
              onChange: (chosen) =>
                props.onColourChange({ kind: "ground", id: chosen }),
            },
            state.options,
          )}
          <MolRadioGroup
            label={fields.percussion}
            options={PERCUSSION_MODES.map((mode) => ({
              value: mode,
              label: fields.percussionModes[mode],
            }))}
            value={state.percussion}
            onChange={(value) =>
              props.onColourChange({ kind: "percussion", mode: value })
            }
          />
          {percussionFields(state, props, messages)}
          <MolFieldGroup
            title={fields.preview}
            fields={colourPreview(state.preview, messages)}
          />
        </>
      );
  }
}

/** The kinds of Perkussion, in the order the editor offers them. */
const PERCUSSION_MODES: readonly PercussionMode[] = ["none", "same", "split"];

function percussionFields(
  state: Extract<ColourEditorState, { kind: "loaded" }>,
  props: Props,
  messages: ManageMessages,
): ReactNode {
  const fields = messages.colourFields;
  const top = (label: string) =>
    colourField(
      {
        key: "percussion-top",
        label,
        chosenId: state.percussionTop.id,
        none: [],
        error: colourError(state.percussionTop.problem, messages),
        onChange: (chosen) =>
          props.onColourChange({ kind: "percussion-top", id: chosen }),
      },
      state.options,
    );
  switch (state.percussion) {
    case "none":
      return null;
    case "same":
      return top(fields.percussionColour);
    case "split":
      return (
        <>
          {top(fields.percussionTop)}
          {colourField(
            {
              key: "percussion-bottom",
              label: fields.percussionBottom,
              chosenId: state.percussionBottom.id,
              none: [],
              error: colourError(state.percussionBottom.problem, messages),
              onChange: (chosen) =>
                props.onColourChange({ kind: "percussion-bottom", id: chosen }),
            },
            state.options,
          )}
        </>
      );
  }
}

/**
 * A field that picks a colour of the palette, each with its swatch.
 * none holds the label of the option for no colour, if the field has
 * one; it chooses the ID "".
 */
function colourField(
  field: {
    readonly key: string;
    readonly label: string;
    readonly chosenId: string;
    readonly none: readonly string[];
    readonly error: string | undefined;
    readonly onChange: (id: string) => void;
  },
  options: readonly ColourOption[],
): ReactNode {
  const ids = new Map([
    ...field.none.map((label) => [label, ""] as const),
    ...options.map((option) => [option.name, option.id] as const),
  ]);
  // IDs are unique, so this is the chosen label, or "" for none.
  const chosen = [...ids]
    .filter(([, id]) => id === field.chosenId)
    .map(([label]) => label)
    .join("");
  return (
    <MolSearchSelect
      key={field.key}
      label={field.label}
      value={chosen}
      options={[...ids.keys()]}
      swatches={new Map(options.map((option) => [option.name, option.drawing]))}
      error={field.error}
      onChange={(name) => {
        const id = ids.get(name);
        switch (typeof id) {
          case "undefined":
            return;
          case "string":
            field.onChange(id);
        }
      }}
    />
  );
}

function colourError(
  problem: "none" | "missing",
  messages: ManageMessages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return messages.problems.colourMissing;
  }
}

function colourPreview(
  preview: ColourPreview,
  messages: ManageMessages,
): ReactNode {
  switch (preview.kind) {
    case "none":
      return null;
    case "incomplete":
      return (
        <AtomText
          text={messages.colourFields.incomplete}
          font="body"
          color="muted"
        />
      );
    case "band":
      return (
        <>
          <AtomColourBand
            segments={preview.parts}
            label={preview.text}
            size="l"
          />
          <AtomText text={preview.text} font="body" />
        </>
      );
  }
}

function generalFields(
  editor: ManageEditor,
  props: Props,
  messages: Messages,
): ReactNode {
  const fields = messages.manage.fields;
  const problems = messages.manage.problems;
  const form = editor.form;
  const text = (field: FormTextField) => ({
    value: form[field],
    autoComplete: "off" as const,
    onChange: (value: string) => props.onFieldChange(field, value),
  });
  return (
    <>
      <MolTextField
        {...text("name")}
        label={fields.name}
        isRequired={true}
        error={missing(editor.problems.name, problems)}
      />
      <MolTextField {...text("abbreviation")} label={fields.abbreviation} />
      <MolTextField
        {...text("type")}
        label={fields.type}
        hint={fields.typeHint}
        suggestions={editor.typeSuggestions}
      />
      <MolTextField
        {...text("city")}
        label={fields.city}
        isRequired={true}
        error={missing(editor.problems.city, problems)}
      />
      <MolTextField
        {...text("umbrella")}
        label={fields.umbrella}
        suggestions={editor.umbrellaSuggestions}
      />
      <MolTextField {...text("umbrellaNumber")} label={fields.umbrellaNumber} />
      <AtomSelect
        label={fields.status}
        value={form.status}
        options={STATUSES.map((status) => ({
          value: status,
          label: messages.page.statuses[status],
        }))}
        onChange={props.onStatusChange}
      />
      <MolFieldGroup
        title={fields.founded}
        fields={
          <>
            <MolTextField
              {...text("foundedDay")}
              label={fields.foundedDay}
              inputMode="numeric"
            />
            <MolTextField
              {...text("foundedMonth")}
              label={fields.foundedMonth}
              inputMode="numeric"
            />
            <MolTextField
              {...text("foundedYear")}
              label={fields.foundedYear}
              inputMode="numeric"
              hint={fields.foundedHint}
              error={foundedError(editor.problems.founded, problems)}
            />
          </>
        }
      />
      <MolTextField {...text("website")} label={fields.website} />
      {organizationField(
        fields.mother,
        editor.mother,
        motherError(editor.problems.mother, problems),
        props.onMotherChange,
        messages,
      )}
      {mergedIntoField(editor, props, messages)}
    </>
  );
}

// Only a merged organization merged into another.
function mergedIntoField(
  editor: ManageEditor,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (editor.form.status) {
    case "active":
    case "suspended":
    case "dissolved":
      return null;
    case "merged":
      return organizationField(
        messages.manage.fields.mergedInto,
        editor.mergedInto,
        mergedIntoError(editor.problems.mergedInto, messages.manage.problems),
        props.onMergedIntoChange,
        messages,
      );
  }
}

function organizationField(
  label: string,
  pick: OrganizationPick,
  error: string | undefined,
  onChange: (id: string | undefined) => void,
  messages: Messages,
): ReactNode {
  const ids = new Map(
    pick.choices.map((choice) => [choiceLabel(choice, messages), choice.id]),
  );
  return (
    <MolSearchSelect
      label={label}
      value={choiceLabel(pick.chosen, messages)}
      options={[...ids.keys()]}
      error={error}
      onChange={(chosen) => onChange(ids.get(chosen))}
    />
  );
}

function choiceLabel(choice: OrganizationChoice, messages: Messages): string {
  switch (choice.kind) {
    case "none":
      return messages.manage.fields.none;
    case "organization":
      return messages.page.link(
        title(choice.type, choice.name, messages),
        choice.city,
      );
  }
}

function contactFields(
  form: OrganizationForm,
  props: Props,
  messages: ManageMessages,
): ReactNode {
  const fields = messages.fields;
  const text = (field: FormTextField) => ({
    value: form[field],
    onChange: (value: string) => props.onFieldChange(field, value),
  });
  return (
    <>
      <MolTextField
        {...text("addressExtra")}
        label={fields.addressExtra}
        hint={fields.addressExtraHint}
        autoComplete="off"
      />
      <MolTextField
        {...text("street")}
        label={fields.street}
        autoComplete="off"
      />
      <MolTextField
        {...text("postalCode")}
        label={fields.postalCode}
        autoComplete="off"
      />
      <MolTextField
        {...text("locality")}
        label={fields.locality}
        autoComplete="off"
      />
      <MolTextField
        {...text("phone")}
        label={fields.phone}
        type="tel"
        autoComplete="off"
      />
      <MolTextField
        {...text("email")}
        label={fields.email}
        type="email"
        autoComplete="off"
      />
    </>
  );
}

function songFields(
  form: OrganizationForm,
  props: Props,
  messages: ManageMessages,
): ReactNode {
  const fields = messages.fields;
  const text = (field: FormTextField) => ({
    value: form[field],
    onChange: (value: string) => props.onFieldChange(field, value),
  });
  return (
    <>
      <MolTextField {...text("motto")} label={fields.motto} />
      <MolTextField
        {...text("colourVerse")}
        label={fields.colourVerse}
        isMultiline={true}
      />
      <MolTextField
        {...text("anthem")}
        label={fields.anthem}
        isMultiline={true}
      />
      <MolTextField
        {...text("foxVerse")}
        label={fields.foxVerse}
        isMultiline={true}
      />
    </>
  );
}

function missing(
  problem: "none" | "missing",
  messages: ManageMessages["problems"],
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return messages.missing;
  }
}

function foundedError(
  problem: FormProblems["founded"],
  messages: ManageMessages["problems"],
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "year-missing":
      return messages.yearMissing;
    case "invalid":
      return messages.invalidDate;
  }
}

function motherError(
  problem: FormProblems["mother"],
  messages: ManageMessages["problems"],
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "cycle":
      return messages.motherCycle;
  }
}

function mergedIntoError(
  problem: FormProblems["mergedInto"],
  messages: ManageMessages["problems"],
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "invalid":
      return messages.invalidMergedInto;
  }
}

/**
 * Refusals and failures of the editor appear in it; those of deleting,
 * whose question closes, appear in the record panel, or above the list
 * while no organization is chosen.
 */
function pageNotice(state: ManageState, messages: ManageMessages): ReactNode {
  switch (state.dialog.kind) {
    case "edit":
      return null;
    case "none":
    case "delete":
      switch (state.detail.kind) {
        case "none":
          return changeNotice(state.notice, messages);
        case "loading":
        case "failed":
        case "gone":
        case "loaded":
          return null;
      }
  }
}

function panelNotice(state: ManageState, messages: ManageMessages): ReactNode {
  switch (state.dialog.kind) {
    case "edit":
      return null;
    case "none":
    case "delete":
      return changeNotice(state.notice, messages);
  }
}

function changeNotice(
  notice: ManageNotice,
  messages: ManageMessages,
): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "gone":
      return <MolNotice tone="danger" text={messages.notices.gone} />;
    case "colours":
      return <MolNotice tone="danger" text={messages.notices.colours} />;
    case "still-referenced":
      return (
        <MolNotice tone="danger" text={messages.notices.stillReferenced} />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.notices.failed} />;
  }
}

function toastState(toast: ManageToast, messages: ManageMessages): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "saved":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.saved,
      };
    case "deleted":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.deleted,
      };
  }
}

/** A closed record panel names no record. */
const NO_RECORD = "";

function recordKey(selectedId: string | undefined): string {
  switch (typeof selectedId) {
    case "string":
      return selectedId;
    case "undefined":
      return NO_RECORD;
  }
}
