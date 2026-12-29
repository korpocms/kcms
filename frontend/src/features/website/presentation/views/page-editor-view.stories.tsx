import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type EditorForm,
  PageEditorView,
  type PageEditorState,
} from "./page-editor-view";
import type { KnownBlock } from "./block-panel";
import type { AddressState } from "./address-section";
import { noImage } from "./image.stories-data";
import type { SeoText } from "./seo-fields";

const textBlock = (
  id: string,
  position: number,
  title: string,
  text: string,
  summary: string,
): KnownBlock => ({
  kind: "known",
  id,
  position,
  label: "Text",
  summary,
  check: "fine",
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

const history = textBlock(
  "b-1",
  1,
  "Geschichte",
  "Das Haus wurde **1901** erbaut.",
  "Geschichte",
);
const garden = textBlock(
  "b-2",
  2,
  "",
  "Im Garten feiern wir jeden Sommer.",
  "Im Garten feiern wir jeden Sommer.",
);

const seoText = (text: string, maxLength: number): SeoText => ({
  text,
  maxLength,
  error: "none",
});

const address: AddressState = {
  address: "/unser-haus",
  change: "enabled",
  dialog: { kind: "closed" },
};

const saved: EditorForm = {
  pageTitle: "Unser Haus",
  address: "/unser-haus",
  previewHref: "/unser-haus?view=preview",
  place: "page",
  status: "changed",
  title: "Unser Haus",
  titleError: "none",
  blocks: [history, garden],
  openBlock: { kind: "none" },
  removal: { kind: "none" },
  blockTypes: [{ type: "core/text/v1", label: "Text" }],
  seo: {
    image: noImage,
    imageError: "none",
    texts: {
      searchTitle: seoText("", 200),
      description: seoText("Zimmer, Garten und Kneipe mitten in Köln.", 500),
      socialTitle: seoText("", 200),
      socialDescription: seoText("", 500),
    },
    indexing: "listed",
  },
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
  address,
  dialog,
  dialogState: "enabled",
  toast: { kind: "none" },
});

const without = (content: PageEditorState["content"]): PageEditorState => ({
  content,
  address,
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
    onSeoTextChange: fn(),
    onSocialImageChange: fn(),
    onIndexingChange: fn(),
    onAddressOpen: fn(),
    onAddressClose: fn(),
    onAddressChange: fn(),
    onAddressSave: fn(),
    onValueChange: fn(),
    onAddBlock: fn(),
    onMoveBlock: fn(),
    onEditBlock: fn(),
    onCloseBlock: fn(),
    onAskRemoveBlock: fn(),
    onKeepBlock: fn(),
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
  play: async ({ args, canvas, canvasElement }) => {
    const press = async (name: string) => {
      const [button] = canvas.getAllByRole("button", { name });
      await userEvent.click(button as HTMLElement);
    };
    const choose = async (menu: string, action: string) => {
      await press(menu);
      await userEvent.click(
        await within(canvasElement.ownerDocument.body).findByRole("menuitem", {
          name: action,
        }),
      );
    };
    await choose("Aktionen für 1. Text", "Nach unten");
    await expect(args.onMoveBlock).toHaveBeenCalledWith("b-1", 1);
    await choose("Aktionen für 2. Text", "Entfernen");
    await expect(args.onAskRemoveBlock).toHaveBeenCalledWith("b-2");
    await press("Bearbeiten");
    await expect(args.onEditBlock).toHaveBeenCalledWith("b-1");
    await press("Veröffentlichen");
    await expect(args.onPublish).toHaveBeenCalledTimes(1);
    await press("Zurückziehen");
    await expect(args.onAsk).toHaveBeenCalledWith("unpublish");
    await expect(
      canvas.getAllByRole("link", { name: "Vorschau (neuer Tab)" })[0],
    ).toHaveAttribute("href", "/unser-haus?view=preview");
    await userEvent.click(
      canvas.getAllByRole("checkbox", {
        name: "In Suchmaschinen anzeigen",
      })[0] as HTMLElement,
    );
    await expect(args.onIndexingChange).toHaveBeenCalledWith("hidden");
    await press("Ändern");
    await expect(args.onAddressOpen).toHaveBeenCalledTimes(1);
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
          position: 1,
          label: "Text",
          summary: undefined,
          check: "flawed",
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
        { kind: "unknown", id: "b-2", position: 2 },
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
    state: {
      ...loaded({
        pageTitle: "Willkommen",
        title: "Willkommen",
        address: "/start",
        place: "homepage",
        status: "published",
        publish: "hidden",
        unpublish: "hidden",
        remove: "homepage",
      }),
      address: { ...address, address: "/start", change: "hidden" },
    },
  },
});

/** Without the frame of the app, the panel lies over the page. */
export const EditingBlock = meta.story({
  parameters: { overlay: true },
  args: { state: loaded({ openBlock: { kind: "open", block: history } }) },
});

export const RemovingBlock = meta.story({
  parameters: { overlay: true },
  args: { state: loaded({ removal: { kind: "asked", block: garden } }) },
  play: async ({ args, canvasElement }) => {
    const [remove] = await within(
      canvasElement.ownerDocument.body,
    ).findAllByRole("button", { name: "Entfernen" });
    await userEvent.click(remove as HTMLElement);
    await expect(args.onRemoveBlock).toHaveBeenCalledWith("b-2");
  },
});

export const Leaving = meta.story({
  parameters: { overlay: true },
  args: {
    state: loaded({ changes: "unsaved", saveState: "enabled" }, "leave"),
  },
});

/** A published page moves, so its old address stops working. */
export const ChangingAddress = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      ...loaded({}),
      address: {
        ...address,
        dialog: {
          kind: "open",
          slug: "haus",
          slugError: "taken",
          oldAddress: "public",
          notice: "none",
          saveState: "enabled",
        },
      },
    },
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
