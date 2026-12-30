import { useState } from "react";
import {
  latestData,
  type ReadState,
} from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import {
  type PageFilterSection,
  usePageFilters,
} from "../../../../core/search-query/public-api/page-filters";
import type {
  ColourChoiceEntry,
  OrganizationEntry,
  OrganizationInputEntry,
  OrganizationLinkEntry,
  OrganizationSaveOutcome,
  OrganizationsFacade,
  OrganizationSummaryEntry,
  PaletteColourEntry,
} from "../../domain/public-api/organizations-facade";
import type {
  DirectoryColours,
  DirectoryUmbrella,
  MaybeText,
} from "../views/directory-view";
import type {
  ColourChange,
  ColourEditorState,
  ColourForm,
  ColourProblems,
  EditorSection,
  FormProblems,
  FormTextField,
  ManageDetailState,
  ManageDialog,
  ManageFieldOption,
  ManageListState,
  ManageNotice,
  ManageRecord,
  ManageRow,
  ManageState,
  ManageStatus,
  ManageToast,
  OrganizationChoice,
  OrganizationForm,
} from "../views/manage-view";
import type { OrganizationPageLink } from "../views/organization-page-view";
import {
  changeColourForm,
  clearColourProblem,
  colourChoiceOfForm,
  colourFormOf,
  colourPreview,
  colourProblems,
  hasColourProblems,
  noColourProblems,
} from "./colour-form";
import {
  byName,
  CURRENT_STATUSES,
  fieldOptions,
  manageList,
  STATUSES,
  valuesInUse,
} from "./manage-list";
import {
  colourChoiceOf,
  duplicateOf,
  EMPTY_FORM,
  formOf,
  formProblems,
  hasProblems,
  inputOf,
  NO_PROBLEMS,
} from "./organization-form";
import {
  ORGANIZATIONS_KEY,
  organizationRead,
  organizationsRead,
  paletteRead,
} from "./organization-queries";

/**
 * The editor as the model keeps it: its section, the organization it
 * changes, null for a new one, the colours that organization keeps, the
 * form, and its problems, and the colours as the colour editor holds
 * them, with their problems.
 */
type Editor = {
  readonly kind: "edit";
  readonly section: EditorSection;
  readonly id: string | null;
  readonly colours: ColourChoiceEntry | null;
  readonly form: OrganizationForm;
  readonly problems: FormProblems;
  readonly colourForm: ColourForm;
  readonly colourProblems: ColourProblems;
};

type Dialog =
  | { readonly kind: "none" }
  | Editor
  | { readonly kind: "delete"; readonly id: string };

/** Which problem a change of a field clears. */
const PROBLEM_OF: Partial<Record<FormTextField, keyof FormProblems>> = {
  name: "name",
  city: "city",
  foundedDay: "founded",
  foundedMonth: "founded",
  foundedYear: "founded",
};

/**
 * The state and actions of the management of the register (PRD 015):
 * the organizations, searched and filtered, the chosen one's record
 * beside them, the one editor that creates an organization and changes
 * a section of the chosen one, its colours too, and deleting it after
 * asking. organizationHref is the address of an organization's page;
 * onOpenPage opens the page of the organization with the slug, and
 * onOpenPalette the palette.
 */
export function useManageViewModel(
  facade: OrganizationsFacade,
  links: {
    readonly organizationHref: (slug: string) => string;
    readonly onOpenPage: (slug: string) => void;
    readonly onOpenPalette: () => void;
  },
) {
  const cache = useReadCache();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [dialog, setDialog] = useState<Dialog>({ kind: "none" });
  const [notice, setNotice] = useState<ManageNotice>("none");
  const [toast, setToast] = useState<ManageToast>({ kind: "none" });
  const [changes, setChanges] = useState(0);
  const organizations = useRead(organizationsRead(facade));
  const all = latestData(organizations) ?? [];
  const typeOptions = fieldOptions(all, (organization) => organization.type);
  const umbrellaOptions = fieldOptions(
    all,
    (organization) => organization.umbrella,
  );
  const filters = usePageFilters([
    { kind: "multi", id: "type", options: typeOptions.map(idOf) },
    { kind: "multi", id: "umbrella", options: umbrellaOptions.map(idOf) },
    {
      kind: "multi",
      id: "status",
      options: STATUSES,
      defaultIds: CURRENT_STATUSES,
    },
  ]);
  const selected = all.find((organization) => organization.id === selectedId);
  const record = useRead(
    selected === undefined ? null : organizationRead(facade, selected.slug),
  );
  const loadedRecord = record.kind === "loaded" ? record.data : null;
  // Only the colour editor needs the palette.
  const palette = useRead(
    dialog.kind === "edit" && dialog.section === "colours"
      ? paletteRead(facade)
      : null,
  );
  const nextKey = () => {
    const key = changes + 1;
    setChanges(key);
    return key;
  };

  const save = useChange({
    run: (input: { id: string | null; organization: OrganizationInputEntry }) =>
      facade.save(input.id, input.organization),
    onOutcome: (outcome) => {
      if (outcome.kind === "saved") {
        setDialog({ kind: "none" });
        setNotice("none");
        setSelectedId(outcome.organization.id);
        setToast({ kind: "saved", key: nextKey() });
        return;
      }
      const problem = problemOf(outcome);
      setNotice(noticeOf(outcome));
      if (problem !== null) {
        setDialog((open) =>
          open.kind === "edit"
            ? { ...open, problems: { ...open.problems, ...problem } }
            : open,
        );
      }
    },
    onSettled: () => cache.invalidate(ORGANIZATIONS_KEY),
  });
  const remove = useChange({
    run: (id: string) => facade.delete(id),
    onOutcome: (outcome) => {
      setDialog({ kind: "none" });
      switch (outcome.kind) {
        // Gone either way, as the user wanted.
        case "deleted":
        case "unknown-organization":
          setSelectedId(undefined);
          setNotice("none");
          setToast({ kind: "deleted", key: nextKey() });
          return;
        case "still-referenced":
          setNotice("still-referenced");
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setNotice("failed");
          return;
      }
    },
    onSettled: () => cache.invalidate(ORGANIZATIONS_KEY),
  });
  const busy = save.isRunning || remove.isRunning;

  const state: ManageState = {
    query,
    filter: {
      type: { ...multi(filters.sections, "type"), options: typeOptions },
      umbrella: {
        ...multi(filters.sections, "umbrella"),
        options: umbrellaOptions,
      },
      status: {
        ...multi(filters.sections, "status"),
        options: STATUSES.map((status) => ({ id: status })),
      },
    },
    list: listState(organizations, (summaries) =>
      manageList(summaries, query, {
        types: filters.selected("type"),
        umbrellas: filters.selected("umbrella"),
        statuses: filters.selected("status"),
      }).map((organization) => row(organization, facade)),
    ),
    selectedId,
    detail: detailState(selectedId, selected, record, (organization) =>
      recordOf(organization, facade, links.organizationHref),
    ),
    dialog: dialogState(dialog, all, loadedRecord, (editor) =>
      colourEditorState(editor, palette, facade),
    ),
    notice,
    toast,
    busy: busy ? "pending" : "enabled",
  };

  const edit = (change: (editor: Editor) => Editor) =>
    setDialog((open) => (open.kind === "edit" ? change(open) : open));

  return {
    state,
    onQueryChange: setQuery,
    onFilterReset: filters.reset,
    onSelect: (id: string) => {
      setSelectedId(id);
      setNotice("none");
    },
    onDetailClose: () => {
      setSelectedId(undefined);
      setNotice("none");
    },
    onOpenPage: () => {
      if (selected !== undefined) {
        links.onOpenPage(selected.slug);
      }
    },
    onCreate: () => {
      setNotice("none");
      setDialog({
        kind: "edit",
        section: "create",
        id: null,
        colours: null,
        form: EMPTY_FORM,
        problems: NO_PROBLEMS,
        colourForm: colourFormOf(null),
        colourProblems: noColourProblems(colourFormOf(null)),
      });
    },
    onEdit: (section: Exclude<EditorSection, "create">) => {
      if (loadedRecord === null) {
        return;
      }
      setNotice("none");
      setDialog({
        kind: "edit",
        section,
        id: loadedRecord.id,
        colours: colourChoiceOf(loadedRecord.colours),
        form: formOf(loadedRecord),
        problems: NO_PROBLEMS,
        colourForm: colourFormOf(loadedRecord.colours),
        colourProblems: noColourProblems(colourFormOf(loadedRecord.colours)),
      });
    },
    onDelete: () => {
      if (selected !== undefined) {
        setNotice("none");
        setDialog({ kind: "delete", id: selected.id });
      }
    },
    onFieldChange: (field: FormTextField, value: string) =>
      edit((open) => {
        const problem = PROBLEM_OF[field];
        return {
          ...open,
          form: { ...open.form, [field]: value },
          problems:
            problem === undefined
              ? open.problems
              : { ...open.problems, [problem]: "none" },
        };
      }),
    onStatusChange: (value: string) =>
      edit((open) => ({
        ...open,
        form: { ...open.form, status: statusOf(value, open.form.status) },
        problems: { ...open.problems, mergedInto: "none" },
      })),
    onMotherChange: (id: string | undefined) =>
      edit((open) =>
        id === undefined
          ? open
          : {
              ...open,
              form: { ...open.form, motherId: id === "" ? null : id },
              problems: { ...open.problems, mother: "none" },
            },
      ),
    onMergedIntoChange: (id: string | undefined) =>
      edit((open) =>
        id === undefined
          ? open
          : {
              ...open,
              form: { ...open.form, mergedIntoId: id === "" ? null : id },
              problems: { ...open.problems, mergedInto: "none" },
            },
      ),
    onColourChange: (change: ColourChange) =>
      edit((open) => ({
        ...open,
        colourForm: changeColourForm(open.colourForm, change),
        colourProblems: clearColourProblem(open.colourProblems, change),
      })),
    onOpenPalette: links.onOpenPalette,
    onDialogSubmit: () => {
      if (busy) {
        return;
      }
      switch (dialog.kind) {
        case "none":
          return;
        case "delete":
          remove.start(dialog.id);
          return;
        case "edit": {
          const problems = formProblems(dialog.form);
          const colours = colourProblems(dialog.colourForm);
          if (hasProblems(problems) || hasColourProblems(colours)) {
            setDialog({ ...dialog, problems, colourProblems: colours });
            return;
          }
          setNotice("none");
          // Only the colour editor changes the colours; every other
          // section keeps them.
          save.start({
            id: dialog.id,
            organization: inputOf(
              dialog.form,
              dialog.section === "colours"
                ? colourChoiceOfForm(dialog.colourForm)
                : dialog.colours,
            ),
          });
          return;
        }
      }
    },
    onDialogClose: () => {
      if (!busy) {
        setDialog({ kind: "none" });
        setNotice("none");
      }
    },
  };
}

function idOf(option: ManageFieldOption): string {
  return option.id;
}

type MultiSection = Omit<
  Extract<PageFilterSection, { kind: "multi" }>,
  "options"
>;

/**
 * The page filter's multi section with the ID, without its options. The
 * page declares every section it asks for, so the inert fallback only
 * keeps the types honest.
 */
function multi(
  sections: readonly PageFilterSection[],
  id: string,
): MultiSection {
  const section = sections.find((candidate) => candidate.id === id);
  if (section?.kind !== "multi") {
    return {
      kind: "multi",
      id,
      selectedIds: [],
      defaultIds: [],
      isSet: false,
      onUnset: () => undefined,
      onChange: () => undefined,
    };
  }
  const { options: _options, ...rest } = section;
  return rest;
}

/**
 * The colour editor of the editor: loading or failed with the palette,
 * then the colours to choose from with their swatches, at most four and
 * at least two stripes, and the live preview.
 */
function colourEditorState(
  editor: Editor,
  palette: ReadState<readonly PaletteColourEntry[]>,
  facade: Pick<OrganizationsFacade, "band" | "colourText">,
): ColourEditorState {
  switch (palette.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded": {
      const form = editor.colourForm;
      const problems = editor.colourProblems;
      return {
        kind: "loaded",
        hasColours: form.hasColours,
        stripes: form.stripeIds.map((id, index) => ({
          id,
          problem: problems.stripes[index] ?? "none",
        })),
        groundId: form.groundId,
        percussion: form.percussion,
        percussionTop: {
          id: form.percussionTopId,
          problem: problems.percussionTop,
        },
        percussionBottom: {
          id: form.percussionBottomId,
          problem: problems.percussionBottom,
        },
        options: palette.data.map((colour) => ({
          id: colour.id,
          name: colour.name,
          drawing: colour.drawing,
        })),
        addStripe: form.stripeIds.length < 4 ? "enabled" : "disabled",
        removeStripe: form.stripeIds.length > 2 ? "enabled" : "disabled",
        preview: colourPreview(form, palette.data, facade),
      };
    }
  }
}

function statusOf(value: string, fallback: ManageStatus): ManageStatus {
  return STATUSES.find((status) => status === value) ?? fallback;
}

function listState(
  organizations: ReadState<readonly OrganizationSummaryEntry[]>,
  rows: (
    organizations: readonly OrganizationSummaryEntry[],
  ) => readonly ManageRow[],
): ManageListState {
  switch (organizations.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return organizations.data.length === 0
        ? { kind: "empty" }
        : {
            kind: "loaded",
            rows: rows(organizations.data),
            total: organizations.data.length,
          };
  }
}

function detailState(
  selectedId: string | undefined,
  selected: OrganizationSummaryEntry | undefined,
  record: ReadState<OrganizationEntry | null>,
  toRecord: (organization: OrganizationEntry) => ManageRecord,
): ManageDetailState {
  if (selectedId === undefined) {
    return { kind: "none" };
  }
  if (selected === undefined) {
    return { kind: "gone" };
  }
  switch (record.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return record.data === null
        ? { kind: "gone" }
        : { kind: "loaded", record: toRecord(record.data) };
  }
}

function dialogState(
  dialog: Dialog,
  organizations: readonly OrganizationSummaryEntry[],
  record: OrganizationEntry | null,
  colours: (editor: Editor) => ColourEditorState,
): ManageDialog {
  switch (dialog.kind) {
    case "none":
      return dialog;
    case "delete":
      return record === null
        ? { kind: "none" }
        : { kind: "delete", type: maybe(record.type), name: record.name };
    case "edit": {
      const others = organizations
        .filter((organization) => organization.id !== dialog.id)
        .sort(byName)
        .map(choiceOf);
      const pick = (id: string | null) => ({
        chosen:
          others.find((choice) => choice.id === id) ??
          ({ kind: "none", id: "" } as const),
        choices: [{ kind: "none", id: "" } as const, ...others],
      });
      const duplicate =
        dialog.section === "create"
          ? duplicateOf(organizations, dialog.form)
          : undefined;
      return {
        kind: "edit",
        section: dialog.section,
        form: dialog.form,
        problems: dialog.problems,
        typeSuggestions: valuesInUse(
          organizations,
          (organization) => organization.type,
        ),
        umbrellaSuggestions: valuesInUse(
          organizations,
          (organization) => organization.umbrella,
        ),
        mother: pick(dialog.form.motherId),
        mergedInto: pick(dialog.form.mergedIntoId),
        duplicate:
          duplicate === undefined
            ? { kind: "none" }
            : {
                kind: "found",
                type: maybe(duplicate.type),
                name: duplicate.name,
                city: duplicate.city,
              },
        colours: colours(dialog),
      };
    }
  }
}

function choiceOf(organization: OrganizationSummaryEntry): OrganizationChoice {
  return {
    kind: "organization",
    id: organization.id,
    type: maybe(organization.type),
    name: organization.name,
    city: organization.city,
  };
}

/** The field problem a refusal of saving points at, or null for none. */
function problemOf(
  outcome: Exclude<OrganizationSaveOutcome, { kind: "saved" | "cancelled" }>,
): Partial<FormProblems> | null {
  switch (outcome.kind) {
    case "invalid-founding-date":
      return { founded: "invalid" };
    case "mother-cycle":
      return { mother: "cycle" };
    case "invalid-merged-into":
      return { mergedInto: "invalid" };
    case "unknown-organization":
    case "unknown-colour":
    case "invalid-colours":
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return null;
  }
}

/** The notice a refusal or failure of saving shows in the editor. */
function noticeOf(
  outcome: Exclude<OrganizationSaveOutcome, { kind: "saved" | "cancelled" }>,
): ManageNotice {
  switch (outcome.kind) {
    case "invalid-founding-date":
    case "mother-cycle":
    case "invalid-merged-into":
      return "none";
    case "unknown-organization":
      return "gone";
    case "unknown-colour":
    case "invalid-colours":
      return "colours";
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}

function row(
  organization: OrganizationSummaryEntry,
  facade: Pick<OrganizationsFacade, "band" | "colourText">,
): ManageRow {
  return {
    id: organization.id,
    name: organization.name,
    abbreviation: maybe(organization.abbreviation),
    type: maybe(organization.type),
    city: organization.city,
    umbrella: umbrella(organization.umbrella, organization.umbrellaNumber),
    colours: coloursOf(organization.colours, facade),
  };
}

function recordOf(
  organization: OrganizationEntry,
  facade: Pick<OrganizationsFacade, "band" | "colourText" | "foundingDateText">,
  organizationHref: (slug: string) => string,
): ManageRecord {
  const link = (other: OrganizationLinkEntry): OrganizationPageLink => ({
    id: other.id,
    href: organizationHref(other.slug),
    type: maybe(other.type),
    name: other.name,
    city: other.city,
  });
  const contact = organization.contact;
  return {
    id: organization.id,
    name: organization.name,
    type: maybe(organization.type),
    abbreviation: maybe(organization.abbreviation),
    city: organization.city,
    umbrella: umbrella(organization.umbrella, organization.umbrellaNumber),
    status: organization.status,
    founded: maybe(
      organization.founded === null
        ? null
        : facade.foundingDateText(organization.founded),
    ),
    website:
      organization.website === null
        ? { kind: "empty" }
        : {
            kind: "link",
            text: organization.website,
            href: websiteHref(organization.website),
          },
    mother: organization.mother === null ? [] : [link(organization.mother)],
    mergedInto:
      organization.mergedInto === null ? [] : [link(organization.mergedInto)],
    colours: coloursOf(organization.colours, facade),
    contact: {
      addressExtra: maybe(contact?.addressExtra ?? null),
      street: maybe(contact?.street ?? null),
      postalCode: maybe(contact?.postalCode ?? null),
      locality: maybe(contact?.locality ?? null),
      phone: maybe(contact?.phone ?? null),
      email: maybe(contact?.email ?? null),
    },
    motto: maybe(organization.motto),
    colourVerse: maybe(organization.colourVerse),
    anthem: maybe(organization.anthem),
    foxVerse: maybe(organization.foxVerse),
  };
}

function coloursOf(
  colours: OrganizationSummaryEntry["colours"],
  facade: Pick<OrganizationsFacade, "band" | "colourText">,
): DirectoryColours {
  return colours === null
    ? { kind: "none" }
    : {
        kind: "band",
        parts: facade.band(colours),
        text: facade.colourText(colours),
      };
}

// A website stored without its scheme still leads to the site.
function websiteHref(website: string): string {
  return /^[a-z][a-z\d+.-]*:/i.test(website) ? website : `https://${website}`;
}

function maybe(text: string | null): MaybeText {
  return text === null ? { kind: "empty" } : { kind: "text", text };
}

// A number without its Dachverband says nothing, so it is left out.
function umbrella(
  name: string | null,
  number: string | null,
): DirectoryUmbrella {
  if (name === null) {
    return { kind: "none" };
  }
  return number === null
    ? { kind: "named", umbrella: name }
    : { kind: "numbered", umbrella: name, number };
}
