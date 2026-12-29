import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type EditorBlock,
  type EditorForm,
  PageEditorView,
  type PageEditorState,
} from "./page-editor-view";

const textBlock = (id: string, title: string, text: string): EditorBlock => ({
  kind: "known",
  id,
  label: "Text",
  refused: "no",
  fields: [
    {
      name: "title",
      label: "Überschrift",
      isRequired: false,
      error: "none",
      control: { kind: "text", text: title, maxLength: 200 },
    },
    {
      name: "text",
      label: "Text",
      isRequired: true,
      error: "none",
      control: { kind: "richText", text, maxLength: 20000 },
    },
  ],
});

const saved: EditorForm = {
  pageTitle: "Unser Haus",
  address: "/unser-haus",
  previewHref: "/unser-haus?view=preview",
  place: "page",
  status: "changed",
  title: "Unser Haus",
  titleError: "none",
  blocks: [
    textBlock("b-1", "Geschichte", "Das Haus wurde **1901** erbaut."),
    textBlock("b-2", "", "Im Garten feiern wir jeden Sommer."),
  ],
  blockTypes: [{ type: "core/text/v1", label: "Text" }],
  changes: "none",
  notice: "none",
  saveState: "disabled",
  publish: "enabled",
  unpublish: "enabled",
  remove: "published",
};

const loaded = (
  form: Partial<EditorForm>,
  dialog: PageEditorState["dialog"] = "none",
): PageEditorState => ({
  content: { kind: "loaded", form: { ...saved, ...form } },
  dialog,
  dialogState: "enabled",
  toast: { kind: "none" },
});

const without = (content: PageEditorState["content"]): PageEditorState => ({
  content,
  dialog: "none",
  dialogState: "enabled",
  toast: { kind: "none" },
});

const meta = preview.meta({
  title: "Features/Website/PageEditor",
  component: PageEditorView,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded({}),
    pages: [{ id: "p-1", name: "Unser Haus (/unser-haus)" }],
    picker: {
      state: { kind: "closed" },
      onSelect: fn(),
      onUpload: fn(),
      onChoose: fn(),
      onClose: fn(),
      onAskDelete: fn(),
      onDeleteClose: fn(),
      onDeleteConfirm: fn(),
    },
    onPickImage: fn(),
    onTitleChange: fn(),
    onValueChange: fn(),
    onAddBlock: fn(),
    onMoveBlock: fn(),
    onRemoveBlock: fn(),
    onSave: fn(),
    onPublish: fn(),
    onAsk: fn(),
    onDialogClose: fn(),
    onDialogConfirm: fn(),
    onBack: fn(),
  },
});

export const Saved = meta.story({
  play: async ({ args, canvas }) => {
    const press = async (name: string) => {
      const [button] = canvas.getAllByRole("button", { name });
      await userEvent.click(button as HTMLElement);
    };
    await press("1. Text nach unten");
    await expect(args.onMoveBlock).toHaveBeenCalledWith("b-1", 1);
    await press("2. Text entfernen");
    await expect(args.onRemoveBlock).toHaveBeenCalledWith("b-2");
    await press("Veröffentlichen");
    await expect(args.onPublish).toHaveBeenCalledTimes(1);
    await press("Zurückziehen");
    await expect(args.onAsk).toHaveBeenCalledWith("unpublish");
    await expect(
      canvas.getAllByRole("link", { name: "Vorschau (neuer Tab)" })[0],
    ).toHaveAttribute("href", "/unser-haus?view=preview");
    (document.activeElement as HTMLElement).blur();
  },
});

export const NewDraft = meta.story({
  args: {
    state: loaded({
      status: "draft",
      blocks: [],
      unpublish: "hidden",
      remove: "enabled",
    }),
  },
  play: async ({ args, canvas, canvasElement }) => {
    const [add] = canvas.getAllByRole("button", {
      name: "Baustein hinzufügen",
    });
    await userEvent.click(add as HTMLElement);
    await userEvent.click(
      await within(canvasElement.ownerDocument.body).findByRole("menuitem", {
        name: "Text",
      }),
    );
    await expect(args.onAddBlock).toHaveBeenCalledWith("core/text/v1");
    (document.activeElement as HTMLElement).blur();
  },
});

export const Unsaved = meta.story({
  args: {
    state: loaded({
      changes: "unsaved",
      saveState: "enabled",
      publish: "disabled",
    }),
  },
  play: async ({ args, canvas }) => {
    const [save] = canvas.getAllByRole("button", { name: "Speichern" });
    await userEvent.click(save as HTMLElement);
    await expect(args.onSave).toHaveBeenCalledTimes(1);
  },
});

export const Rejected = meta.story({
  args: {
    state: loaded({
      changes: "unsaved",
      saveState: "enabled",
      publish: "disabled",
      notice: "rejected",
      title: "",
      titleError: "required",
      blocks: [
        {
          kind: "known",
          id: "b-1",
          label: "Text",
          refused: "yes",
          fields: [
            {
              name: "text",
              label: "Text",
              isRequired: true,
              error: "required",
              control: { kind: "richText", text: "", maxLength: 20000 },
            },
          ],
        },
        { kind: "unknown", id: "b-2" },
      ],
    }),
  },
});

export const Outdated = meta.story({
  args: {
    state: loaded({
      changes: "unsaved",
      saveState: "enabled",
      publish: "disabled",
      notice: "outdated",
    }),
  },
  play: async ({ args, canvas }) => {
    const [load] = canvas.getAllByRole("button", {
      name: "Neuen Stand laden",
    });
    await userEvent.click(load as HTMLElement);
    await expect(args.onAsk).toHaveBeenCalledWith("discard");
  },
});

/** The homepage for someone who may edit but not publish. */
export const Homepage = meta.story({
  args: {
    state: loaded({
      pageTitle: "Willkommen",
      title: "Willkommen",
      address: "/start",
      place: "homepage",
      status: "published",
      publish: "hidden",
      unpublish: "hidden",
      remove: "homepage",
    }),
  },
});

export const Leaving = meta.story({
  parameters: { overlay: true },
  args: {
    state: loaded({ changes: "unsaved", saveState: "enabled" }, "leave"),
  },
});

export const Deleting = meta.story({
  parameters: { overlay: true },
  args: {
    state: loaded(
      { status: "draft", unpublish: "hidden", remove: "enabled" },
      "delete",
    ),
  },
});

export const Loading = meta.story({
  args: { state: without({ kind: "loading" }) },
});

export const Failed = meta.story({
  args: { state: without({ kind: "failed" }) },
});

export const Missing = meta.story({
  args: { state: without({ kind: "missing" }) },
});
