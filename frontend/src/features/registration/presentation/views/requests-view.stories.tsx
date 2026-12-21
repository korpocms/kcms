import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type RequestEntry,
  type RequestsState,
  RequestsView,
} from "./requests-view";

const ben: RequestEntry = {
  id: "r-1",
  name: "Ben Berg",
  email: "ben@verein.example",
  birthday: new Date(2004, 4, 6),
  submittedAt: new Date(2026, 11, 20, 18, 30),
  status: { kind: "open" },
};

const archivedBen: RequestEntry = {
  ...ben,
  status: { kind: "archived", archivedAt: new Date(2026, 11, 21, 9, 15) },
};

const loaded: RequestsState = {
  shown: "open",
  list: {
    kind: "loaded",
    requests: [
      ben,
      {
        ...ben,
        id: "r-2",
        name: "Carla Christ",
        email: "carla@verein.example",
      },
    ],
  },
  selected: { kind: "none" },
  memberChoice: "",
  members: [
    { id: "m-1", name: "Anna Adler" },
    { id: "m-2", name: "David Dorn" },
  ],
  notice: "none",
  confirmArchive: "closed",
  toast: { kind: "none" },
  busy: "enabled",
};

const meta = preview.meta({
  title: "Features/Registration/Requests",
  component: RequestsView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    navigation: null,
    onSelect: fn(),
    onShowChange: fn(),
    onMemberChange: fn(),
    onCreate: fn(),
    onArchive: fn(),
    onArchiveConfirm: fn(),
    onArchiveCancel: fn(),
    onRestore: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvas }) => {
    const [open] = canvas.getAllByRole("tab", { name: "Offen" });
    await expect(open).toHaveAttribute("aria-selected", "true");
    const [archived] = canvas.getAllByRole("tab", { name: "Archiviert" });
    await userEvent.click(archived);
    await expect(args.onShowChange).toHaveBeenCalledWith("archived");
    const [request] = canvas.getAllByRole("button", { name: /Carla/ });
    await userEvent.click(request);
    await expect(args.onSelect).toHaveBeenCalledWith("r-2");
  },
});

export const Selected = meta.story({
  args: {
    state: { ...loaded, selected: { kind: "request", request: ben } },
  },
  play: async ({ args, canvas }) => {
    const [member] = canvas.getAllByRole("combobox", { name: "Mitglied" });
    await expect(member).toHaveValue("");
    await expect(member).toHaveTextContent("Neues Mitglied anlegen");
    await userEvent.selectOptions(member, "m-2");
    await expect(args.onMemberChange).toHaveBeenCalledWith("m-2");
    const [create] = canvas.getAllByRole("button", { name: "Konto anlegen" });
    await userEvent.click(create);
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
    const [archive] = canvas.getAllByRole("button", { name: "Archivieren" });
    await userEvent.click(archive);
    await expect(args.onArchive).toHaveBeenCalledTimes(1);
  },
});

export const NotPermitted = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "request", request: ben },
      notice: "not-permitted",
    },
  },
});

export const EmailTaken = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "request", request: ben },
      notice: "email-taken",
    },
  },
});

export const Created = meta.story({
  args: {
    state: {
      ...loaded,
      toast: { kind: "done", key: "t-1", decision: "created" },
    },
  },
  play: async ({ canvas }) => {
    for (const status of canvas.getAllByRole("status")) {
      await expect(status).toHaveTextContent("Konto angelegt.");
    }
  },
});

export const Archived = meta.story({
  args: {
    state: {
      ...loaded,
      toast: { kind: "done", key: "t-2", decision: "archived" },
    },
  },
});

export const ConfirmArchive = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "request", request: ben },
      confirmArchive: "open",
    },
  },
  play: async ({ args, canvasElement }) => {
    const document = canvasElement.ownerDocument;
    // Both themes open the dialog; the one opened last has the focus.
    const cancels = await within(document.body).findAllByRole("button", {
      name: "Abbrechen",
    });
    await waitFor(() => expect(cancels).toContain(document.activeElement));
    await userEvent.keyboard("{Enter}");
    await expect(args.onArchiveCancel).toHaveBeenCalled();
  },
});

export const Deciding = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "request", request: ben },
      busy: "pending",
    },
  },
});

export const Empty = meta.story({
  args: { state: { ...loaded, list: { kind: "loaded", requests: [] } } },
});

export const Loading = meta.story({
  args: { state: { ...loaded, list: { kind: "loading" } } },
});

export const Refused = meta.story({
  args: { state: { ...loaded, notice: "refused" } },
});

export const Failed = meta.story({
  args: { state: { ...loaded, list: { kind: "failed" }, notice: "failed" } },
});

export const LinkExistingMember = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "request", request: ben },
      memberChoice: "m-2",
    },
  },
});

export const MemberHasAccount = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "request", request: ben },
      memberChoice: "m-1",
      notice: "member-has-account",
    },
  },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent(
        "Dieses Mitglied hat schon ein Konto.",
      );
    }
  },
});

export const WithoutMemberChoices = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "request", request: ben },
      members: [],
    },
  },
});

const archived: RequestsState = {
  ...loaded,
  shown: "archived",
  list: {
    kind: "loaded",
    requests: [
      archivedBen,
      {
        ...archivedBen,
        id: "r-3",
        name: "Emil Eck",
        email: "emil@verein.example",
      },
    ],
  },
};

export const ArchivedList = meta.story({
  args: { state: archived },
  play: async ({ canvas }) => {
    for (const request of canvas.getAllByRole("button", { name: /Ben Berg/ })) {
      await expect(request).toHaveTextContent("Archiviert am");
    }
  },
});

export const ArchivedSelected = meta.story({
  args: {
    state: { ...archived, selected: { kind: "request", request: archivedBen } },
  },
  play: async ({ args, canvas }) => {
    for (const badge of canvas.getAllByText("Archiviert am")) {
      await expect(badge).toBeVisible();
    }
    await expect(
      canvas.queryAllByRole("button", { name: "Konto anlegen" }),
    ).toHaveLength(0);
    await expect(
      canvas.queryAllByRole("combobox", { name: "Mitglied" }),
    ).toHaveLength(0);
    const [restore] = canvas.getAllByRole("button", {
      name: "Wiederherstellen",
    });
    await userEvent.click(restore);
    await expect(args.onRestore).toHaveBeenCalled();
  },
});

export const Restored = meta.story({
  args: {
    state: {
      ...archived,
      toast: { kind: "done", key: "t-3", decision: "restored" },
    },
  },
  play: async ({ canvas }) => {
    for (const status of canvas.getAllByRole("status")) {
      await expect(status).toHaveTextContent(
        "Registrierung wiederhergestellt.",
      );
    }
  },
});

export const Restoring = meta.story({
  args: {
    state: {
      ...archived,
      selected: { kind: "request", request: archivedBen },
      busy: "pending",
    },
  },
});

export const RestoreRefused = meta.story({
  args: {
    state: {
      ...archived,
      selected: { kind: "request", request: archivedBen },
      notice: "refused",
    },
  },
  play: async ({ canvas }) => {
    for (const text of canvas.getAllByText(
      "Das ging nicht: Die Registrierung gibt es nicht mehr.",
    )) {
      await expect(text).toBeVisible();
    }
  },
});

export const ArchivedEmpty = meta.story({
  args: {
    state: { ...archived, list: { kind: "loaded", requests: [] } },
  },
  play: async ({ canvas }) => {
    for (const text of canvas.getAllByText(
      "Keine archivierten Registrierungen",
    )) {
      await expect(text).toBeVisible();
    }
  },
});
