import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type SemesterRecordState,
  SemesterRecordView,
} from "./semester-record-view";

const existing: SemesterRecordState = {
  selectedId: "sem-1",
  detail: {
    kind: "existing",
    semester: {
      id: "sem-1",
      displayName: "WS 2026/27",
      startsOn: "2026-10-01",
      end: { kind: "open" },
      isCurrent: true,
    },
    assignments: [
      {
        id: "p-1|m-1",
        position: { kind: "known", name: "Senior" },
        member: { kind: "known", name: "Max Muster" },
        charge: "open",
        canDischarge: true,
      },
      {
        id: "p-3|m-3",
        position: { kind: "known", name: "Fuchsmajor" },
        member: { kind: "known", name: "Erika Beispiel" },
        charge: "discharged",
        canDischarge: false,
      },
      {
        id: "p-4|m-4",
        position: { kind: "known", name: "Consenior" },
        member: { kind: "known", name: "Karl Schmidt" },
        charge: "not-discharged",
        canDischarge: true,
      },
      {
        id: "p-2|m-2",
        position: { kind: "unknown" },
        member: { kind: "unknown" },
        charge: "none",
        canDischarge: false,
      },
    ],
  },
  dialog: { kind: "none" },
  notice: "none",
  toast: { kind: "none" },
  busy: "enabled",
};

const form = {
  displayName: "WS 2026/27",
  startsOn: "2026-10-01",
  nameProblem: "none",
  startsOnProblem: "none",
} as const;

const meta = preview.meta({
  title: "Features/Semesters/Semester Record",
  component: SemesterRecordView,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: existing,
    onClose: fn(),
    onOpenPage: fn(),
    onEdit: fn(),
    onDelete: fn(),
    onAssign: fn(),
    onRemoveAssignment: fn(),
    onDischarge: fn(),
    onDisplayNameChange: fn(),
    onStartsOnChange: fn(),
    onPositionChange: fn(),
    onMemberChange: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

export const Existing = meta.story({
  args: {
    state: { ...existing, toast: { kind: "shown", key: 1, change: "saved" } },
  },
  play: async ({ args }) => {
    // Each theme opens the semester; the dark copy lies on top.
    const panel = within(
      (await screen.findAllByRole("dialog")).at(-1) ?? document.body,
    );
    await userEvent.click(panel.getByRole("button", { name: "Seite öffnen" }));
    await expect(args.onOpenPage).toHaveBeenCalledTimes(1);
    await userEvent.click(
      panel.getByRole("button", { name: "Aktionen für Senior: Max Muster" }),
    );
    let menu = await screen.findByRole("menu", {
      name: "Aktionen für Senior: Max Muster",
    });
    await expect(
      within(menu).getByRole("menuitem", { name: "Nicht dechargieren" }),
    ).toBeVisible();
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Dechargieren" }),
    );
    await expect(args.onDischarge).toHaveBeenCalledWith("p-1|m-1", true);
    await waitFor(() =>
      expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
    );
    await userEvent.click(
      panel.getByRole("button", { name: "Aktionen für WS 2026/27" }),
    );
    menu = await screen.findByRole("menu", { name: "Aktionen für WS 2026/27" });
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Löschen" }),
    );
    await expect(args.onDelete).toHaveBeenCalledTimes(1);
    await userEvent.click(panel.getByRole("button", { name: "Schließen" }));
    await expect(args.onClose).toHaveBeenCalled();
  },
});

export const Edit = meta.story({
  args: {
    state: { ...existing, busy: "pending", dialog: { kind: "edit", form } },
  },
});

export const Assign = meta.story({
  args: {
    state: {
      ...existing,
      notice: "refused",
      dialog: {
        kind: "assign",
        positionOptions: [{ value: "p-1", label: "Senior" }],
        memberOptions: [{ value: "m-1", label: "Max Muster" }],
        positionId: "p-1",
        memberId: "m-1",
      },
    },
  },
});

export const ConfirmDelete = meta.story({
  args: {
    state: { ...existing, dialog: { kind: "delete", name: "WS 2026/27" } },
  },
  play: async ({ args, canvasElement }) => {
    const [alert] = within(canvasElement.ownerDocument.body).getAllByRole(
      "alertdialog",
    );
    const [confirm] = within(alert).getAllByRole("button", { name: "Löschen" });
    await userEvent.click(confirm);
    await expect(args.onDialogSubmit).toHaveBeenCalledTimes(1);
  },
});

export const ConfirmRemove = meta.story({
  args: {
    state: {
      ...existing,
      dialog: {
        kind: "remove",
        position: { kind: "known", name: "Senior" },
        member: { kind: "known", name: "Max Muster" },
      },
    },
  },
});

export const ChangeFailed = meta.story({
  args: { state: { ...existing, notice: "failed" } },
  play: async () => {
    const panel = within(
      (await screen.findAllByRole("dialog")).at(-1) ?? document.body,
    );
    await expect(
      panel.getByText(
        "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      ),
    ).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { state: { ...existing, detail: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...existing, detail: { kind: "failed" } } },
});
