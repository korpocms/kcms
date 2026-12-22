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
            inclusion: { kind: "none" },
          },
          {
            name: "members.edit",
            label: "Mitglieder bearbeiten",
            description: "Legt Mitglieder an und ändert ihre Daten.",
            isSelected: false,
            inclusion: { kind: "none" },
          },
        ],
      },
      {
        source: "registration",
        permissions: [
          {
            name: "registration.manage",
            label: "Registrierungen bearbeiten",
            description: "Nimmt Registrierungen an oder lehnt sie ab.",
            isSelected: true,
            inclusion: { kind: "none" },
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
            inclusion: { kind: "none" },
          },
        ],
      },
    ],
  },
  notice: "none",
  submitState: "enabled",
};

const description =
  "Wer diese Funktion im aktuellen Semester innehat, erhält diese Rechte zusätzlich zu den Rechten aus Status und anderen Funktionen.";

const section: GroupPermissionsState = {
  granted: {
    kind: "loaded",
    labels: ["Mitglieder ansehen", "Registrierungen bearbeiten"],
  },
  description,
  editing: "allowed",
  panel: { kind: "closed" },
  toast: { kind: "none" },
};

const loaded: GroupPermissionsState = { ...section, panel };

const meta = preview.meta({
  title: "Features/Access/GroupPermissions",
  component: GroupPermissionsView,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: section,
    onEdit: fn(),
    onToggle: fn(),
    onSubmit: fn(),
    onClose: fn(),
  },
});

export const Section = meta.story({
  play: async ({ args, canvas }) => {
    const [list] = canvas.getAllByRole("list", { name: "Zusätzliche Rechte" });
    await expect(list).toHaveTextContent("Mitglieder ansehen");
    await expect(canvas.getAllByText(description)[0]).toBeVisible();
    const [edit] = canvas.getAllByRole("button", { name: "Bearbeiten" });
    await userEvent.click(edit as HTMLElement);
    await expect(args.onEdit).toHaveBeenCalledTimes(1);
  },
});

export const Locked = meta.story({
  args: { state: { ...section, editing: "locked" } },
  play: async ({ canvas }) => {
    const [list] = canvas.getAllByRole("list", { name: "Zusätzliche Rechte" });
    await expect(list).toHaveTextContent("Mitglieder ansehen");
    await expect(
      canvas.queryAllByRole("button", { name: "Bearbeiten" }),
    ).toHaveLength(0);
  },
});

export const Empty = meta.story({
  args: { state: { ...section, granted: { kind: "loaded", labels: [] } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Keine zusätzlichen Rechte.")[0],
    ).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { state: { ...section, granted: { kind: "loading" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("button", { name: "Bearbeiten" }),
    ).toHaveLength(0);
  },
});

export const LoadFailed = meta.story({
  args: { state: { ...section, granted: { kind: "failed" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Die Rechte konnten nicht geladen werden. Bitte versuche es erneut.",
      )[0],
    ).toBeVisible();
  },
});

export const PanelOpen = meta.story({
  args: { state: loaded },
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

const includedPanel: OpenPanel = {
  ...panel,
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
            isSelected: false,
            inclusion: { kind: "included", by: "Mitglieder bearbeiten" },
          },
          {
            name: "members.edit",
            label: "Mitglieder bearbeiten",
            description: "Legt Mitglieder an und ändert ihre Daten.",
            isSelected: true,
            inclusion: { kind: "none" },
          },
        ],
      },
    ],
  },
};

export const PanelIncluded = meta.story({
  args: { state: { ...section, panel: includedPanel } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const panel = body
      .getAllByRole("dialog", { name: "Rechte: Fuchsmajor" })
      .at(-1);
    const included = within(panel as HTMLElement).getByRole("checkbox", {
      name: "Mitglieder ansehen",
    });
    await expect(included).toBeChecked();
    await expect(included).toBeDisabled();
    await expect(
      within(panel as HTMLElement).getByText(
        /Enthalten in „Mitglieder bearbeiten“/,
      ),
    ).toBeVisible();
  },
});

export const PanelLoading = meta.story({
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

export const PanelLoadFailed = meta.story({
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
      ...section,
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
