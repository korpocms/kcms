import { useState } from "react";
import {
  latestData,
  type ReadState,
} from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  OrganizationsFacade,
  PaletteColourEntry,
} from "../../domain/public-api/organizations-facade";
import type { MaybeText } from "../views/directory-view";
import type {
  ColourEditForm,
  ColourEditProblems,
  ColourEditTextField,
  PaletteDetailState,
  PaletteDialog,
  PaletteListState,
  PaletteNotice,
  PaletteRecord,
  PaletteState,
  PaletteSwatch,
  PaletteToast,
} from "../views/palette-view";
import { ORGANIZATIONS_KEY, paletteRead } from "./organization-queries";
import {
  colourEditFormOf,
  colourEditProblems,
  colourInputOf,
  contrastOf,
  EMPTY_COLOUR_EDIT_FORM,
  hasColourEditProblems,
  NO_COLOUR_EDIT_PROBLEMS,
  pickerValueOf,
} from "./palette-list";

/**
 * The editor as the model keeps it: the colour it changes, null for a
 * new one, the form, and its problems.
 */
type Editor = {
  readonly kind: "edit";
  readonly id: string | null;
  readonly form: ColourEditForm;
  readonly problems: ColourEditProblems;
};

type Dialog =
  | { readonly kind: "none" }
  | Editor
  | { readonly kind: "delete"; readonly id: string };

/** Which problem a change of a field clears. */
const PROBLEM_OF: Record<ColourEditTextField, keyof ColourEditProblems> = {
  name: "name",
  aliases: "aliases",
  adjective: "adjective",
  drawing: "drawing",
};

type Facade = Pick<
  OrganizationsFacade,
  | "colours"
  | "saveColour"
  | "deleteColour"
  | "band"
  | "colourText"
  | "colourPhrases"
>;

/**
 * The state and actions of the palette (PRD 015): its colours, the
 * chosen one beside them, the one editor that adds a colour and changes
 * the chosen one, and deleting a colour no organization uses after
 * asking. onBack returns to the organizations.
 */
export function usePaletteViewModel(
  facade: Facade,
  links: { readonly onBack: () => void },
) {
  const cache = useReadCache();
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [dialog, setDialog] = useState<Dialog>({ kind: "none" });
  const [notice, setNotice] = useState<PaletteNotice>("none");
  const [toast, setToast] = useState<PaletteToast>({ kind: "none" });
  const [changes, setChanges] = useState(0);
  const palette = useRead(paletteRead(facade));
  const all = latestData(palette) ?? [];
  const selected = all.find((colour) => colour.id === selectedId);
  const nextKey = () => {
    const key = changes + 1;
    setChanges(key);
    return key;
  };

  const save = useChange({
    run: (input: { id: string | null; form: ColourEditForm }) =>
      facade.saveColour(input.id, colourInputOf(input.form)),
    onOutcome: (outcome) => {
      switch (outcome.kind) {
        case "saved":
          setDialog({ kind: "none" });
          setNotice("none");
          setSelectedId(outcome.colour.id);
          setToast({ kind: "saved", key: nextKey() });
          return;
        case "name-taken":
          refuse({ name: "taken" });
          return;
        case "alias-taken":
          refuse({ aliases: "taken" });
          return;
        case "invalid-drawing":
          refuse({ drawing: "invalid" });
          return;
        case "unknown-colour":
          setNotice("gone");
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
  const remove = useChange({
    run: (id: string) => facade.deleteColour(id),
    onOutcome: (outcome) => {
      setDialog({ kind: "none" });
      switch (outcome.kind) {
        // Gone either way, as the user wanted.
        case "deleted":
        case "unknown-colour":
          setSelectedId(undefined);
          setNotice("none");
          setToast({ kind: "deleted", key: nextKey() });
          return;
        case "in-use":
          setNotice("in-use");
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

  const refuse = (problem: Partial<ColourEditProblems>) =>
    setDialog((open) =>
      open.kind === "edit"
        ? { ...open, problems: { ...open.problems, ...problem } }
        : open,
    );
  const edit = (change: (editor: Editor) => Editor) =>
    setDialog((open) => (open.kind === "edit" ? change(open) : open));

  const state: PaletteState = {
    list: listState(palette, facade),
    selectedId,
    detail: detailState(selectedId, selected, all, facade),
    dialog: dialogState(dialog, all, facade),
    notice,
    toast,
    busy: busy ? "pending" : "enabled",
  };

  return {
    state,
    onBack: links.onBack,
    onSelect: (id: string) => {
      setSelectedId(id);
      setNotice("none");
    },
    onDetailClose: () => {
      setSelectedId(undefined);
      setNotice("none");
    },
    onCreate: () => {
      setNotice("none");
      setDialog({
        kind: "edit",
        id: null,
        form: EMPTY_COLOUR_EDIT_FORM,
        problems: NO_COLOUR_EDIT_PROBLEMS,
      });
    },
    onEdit: () => {
      if (selected !== undefined) {
        setNotice("none");
        setDialog({
          kind: "edit",
          id: selected.id,
          form: colourEditFormOf(selected),
          problems: NO_COLOUR_EDIT_PROBLEMS,
        });
      }
    },
    onDelete: () => {
      if (selected !== undefined && selected.usage === 0) {
        setNotice("none");
        setDialog({ kind: "delete", id: selected.id });
      }
    },
    onFieldChange: (field: ColourEditTextField, value: string) =>
      edit((open) => ({
        ...open,
        form: { ...open.form, [field]: value },
        problems: { ...open.problems, [PROBLEM_OF[field]]: "none" },
      })),
    onInvariableChange: (invariable: boolean) =>
      edit((open) => ({ ...open, form: { ...open.form, invariable } })),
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
          const problems = colourEditProblems(dialog.form);
          if (hasColourEditProblems(problems)) {
            setDialog({ ...dialog, problems });
            return;
          }
          setNotice("none");
          save.start({ id: dialog.id, form: dialog.form });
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

function listState(
  palette: ReadState<readonly PaletteColourEntry[]>,
  facade: Pick<Facade, "colourPhrases">,
): PaletteListState {
  switch (palette.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return palette.data.length === 0
        ? { kind: "empty" }
        : {
            kind: "loaded",
            rows: palette.data.map((colour) => ({
              id: colour.id,
              name: colour.name,
              swatch: swatchOf(colour.drawing),
              aliases: aliasesOf(colour.aliases),
              groundPhrase: facade.colourPhrases(colour).ground,
              usage: colour.usage,
            })),
          };
  }
}

function detailState(
  selectedId: string | undefined,
  selected: PaletteColourEntry | undefined,
  palette: readonly PaletteColourEntry[],
  facade: Pick<Facade, "band" | "colourText" | "colourPhrases">,
): PaletteDetailState {
  if (selectedId === undefined) {
    return { kind: "none" };
  }
  return selected === undefined
    ? { kind: "gone" }
    : { kind: "loaded", record: recordOf(selected, palette, facade) };
}

// The sample shows the colour as the top stripe above the colour that
// stands out most against it.
function recordOf(
  colour: PaletteColourEntry,
  palette: readonly PaletteColourEntry[],
  facade: Pick<Facade, "band" | "colourText" | "colourPhrases">,
): PaletteRecord {
  const contrast = contrastOf(colour, palette);
  const sample = {
    stripes: contrast === undefined ? [colour] : [colour, contrast],
    ground: null,
    percussionTop: null,
    percussionBottom: null,
  };
  const phrases = facade.colourPhrases(colour);
  return {
    id: colour.id,
    name: colour.name,
    swatch: swatchOf(colour.drawing),
    sample: { parts: facade.band(sample), text: facade.colourText(sample) },
    aliases: aliasesOf(colour.aliases),
    groundPhrase: phrases.ground,
    percussionPhrase: phrases.percussion,
    usage: colour.usage,
  };
}

function dialogState(
  dialog: Dialog,
  palette: readonly PaletteColourEntry[],
  facade: Pick<Facade, "colourPhrases">,
): PaletteDialog {
  switch (dialog.kind) {
    case "none":
      return dialog;
    case "delete": {
      const colour = palette.find((candidate) => candidate.id === dialog.id);
      return colour === undefined
        ? { kind: "none" }
        : { kind: "delete", name: colour.name };
    }
    case "edit": {
      const adjective = dialog.form.adjective.trim();
      return {
        kind: "edit",
        mode: dialog.id === null ? "create" : "change",
        form: dialog.form,
        problems: dialog.problems,
        phrases:
          adjective === ""
            ? { kind: "none" }
            : {
                kind: "phrases",
                ...facade.colourPhrases({
                  adjective,
                  invariable: dialog.form.invariable,
                }),
              },
        picker: pickerValueOf(dialog.form.drawing),
      };
    }
  }
}

function swatchOf(drawing: string | null): PaletteSwatch {
  return drawing === null
    ? { kind: "missing" }
    : { kind: "drawn", colour: drawing };
}

function aliasesOf(aliases: readonly string[]): MaybeText {
  return aliases.length === 0
    ? { kind: "empty" }
    : { kind: "text", text: aliases.join(", ") };
}
