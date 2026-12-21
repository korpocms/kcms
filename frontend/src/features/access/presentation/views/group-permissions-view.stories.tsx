import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type GroupPermissionsState,
  GroupPermissionsView,
} from "./group-permissions-view";

type OpenPanel = Extract<GroupPermissionsState["panel"], { kind: "open" }>;

const panel: OpenPanel = {
  kind: "open",
  groupName: "Fuchsmajor",
  content: {
    kind: "loaded",
    sections: [
      {
        source: "members",
        permissions: [
          {
            name: "members.view",
            label: "Mitglieder ansehen",
            description: "Sieht die Mitgliederliste und ihre Daten.",
            isSelected: true,
          },
          {
            name: "members.edit",
            label: "Mitglieder bearbeiten",
            description: "Legt Mitglieder an und ändert ihre Daten.",
            isSelected: false,
          },
        ],
      },
      {
        source: "registration",
        permissions: [
          {
            name: "registration.manage",
            label: "Registrierungsanträge bearbeiten",
            description: "Nimmt Registrierungen an oder lehnt sie ab.",
            isSelected: true,
          },
        ],
      },
      {
        source: "example",
        permissions: [
          {
            name: "example.use",
            label: "Beispiel nutzen",
            description: "Ein Recht eines Plugins.",
            isSelected: false,
          },
        ],
      },
    ],
  },
  notice: "none",
  submitState: "enabled",
};

const loaded: GroupPermissionsState = { panel, toast: { kind: "none" } };

const meta = preview.meta({
  title: "Features/Access/GroupPermissions",
  component: GroupPermissionsView,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    onToggle: fn(),
    onSubmit: fn(),
    onClose: fn(),
  },
});

export const Loaded = meta.story({
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // The panel of the dark copy opened last, so only it takes input.
    const panel = body
      .getAllByRole("dialog", { name: "Rechte: Fuchsmajor" })
      .at(-1);
    const inPanel = within(panel as HTMLElement);
    await expect(
      inPanel.getByRole("heading", { name: "Registrierung" }),
    ).toBeVisible();
    await expect(
      inPanel.getByRole("heading", { name: "example" }),
    ).toBeVisible();
    await userEvent.click(
      inPanel.getByRole("checkbox", { name: "Mitglieder bearbeiten" }),
    );
    await expect(args.onToggle).toHaveBeenCalledWith("members.edit", true);
    await userEvent.click(inPanel.getByRole("button", { name: "Speichern" }));
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    await userEvent.click(inPanel.getByRole("button", { name: "Abbrechen" }));
    await expect(args.onClose).toHaveBeenCalled();
  },
});

export const Loading = meta.story({
  args: {
    state: {
      ...loaded,
      panel: {
        kind: "open",
        groupName: "Bursch",
        content: { kind: "loading" },
        notice: "none",
        submitState: "disabled",
      },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const save of body.getAllByRole("button", { name: "Speichern" })) {
      await expect(save).toBeDisabled();
    }
  },
});

export const LoadFailed = meta.story({
  args: {
    state: {
      ...loaded,
      panel: {
        kind: "open",
        groupName: "Bursch",
        content: { kind: "failed" },
        notice: "none",
        submitState: "disabled",
      },
    },
  },
});

export const Saving = meta.story({
  args: {
    state: {
      ...loaded,
      panel: { ...panel, notice: "failed", submitState: "pending" },
    },
  },
});

export const UnknownPermission = meta.story({
  args: {
    state: {
      ...loaded,
      panel: { ...panel, notice: "unknown-permission" },
    },
  },
});

export const Saved = meta.story({
  args: {
    state: {
      panel: { kind: "closed" },
      toast: { kind: "saved", key: 1, name: "Fuchsmajor" },
    },
  },
  play: async ({ canvas, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.queryAllByRole("dialog")).toHaveLength(0);
    const [status] = canvas.getAllByRole("status");
    await expect(status).toHaveTextContent(
      "Die Rechte von Fuchsmajor sind gespeichert.",
    );
  },
});
