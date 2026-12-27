import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type RequestEntry,
  type RequestsState,
  RequestsView,
} from "./requests-view";

const chooseArchived = fn();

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
  filter: { shown: "open", order: "oldest" },
  filterSections: [
    {
      kind: "single",
      id: "shown",
      selectedId: "open",
      defaultId: "open",
      isSet: false,
      onUnset: fn(),
      options: [
        { id: "open", onSelect: fn() },
        { id: "archived", onSelect: chooseArchived },
      ],
    },
    {
      kind: "single",
      id: "order-open",
      selectedId: "oldest",
      defaultId: "oldest",
      isSet: false,
      onUnset: fn(),
      options: [
        { id: "oldest", onSelect: fn() },
        { id: "newest", onSelect: fn() },
      ],
    },
  ],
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
  review: "closed",
  decision: "create",
  memberChoice: "m-1",
  members: [
    { id: "m-1", name: "Anna Adler" },
    { id: "m-2", name: "David Dorn" },
  ],
  statusChoice: "s-1",
  statuses: [
    { id: "s-1", name: "Fux" },
    { id: "s-2", name: "Bursch" },
  ],
  since: "",
  sinceProblem: "none",
  invitationMail: { kind: "available" },
  invitation: { kind: "closed" },
  notice: "none",
  confirmArchive: "closed",
  toast: { kind: "none" },
  busy: "enabled",
};

const LINK =
  "https://verein.example/app/password#q3Vh8m1lG0bR4xY7nT2pK9sW5cJ6dF1aE3uZ8oI4vNc";

const meta = preview.meta({
  title: "Features/Registration/Requests",
  component: RequestsView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    onSelect: fn(),
    onDetailClose: fn(),
    onFilterReset: fn(),
    onReviewOpenChange: fn(),
    onDecisionChange: fn(),
    onMemberChange: fn(),
    onStatusChange: fn(),
    onSinceChange: fn(),
    onDecide: fn(),
    onArchiveConfirm: fn(),
    onArchiveCancel: fn(),
    onRestore: fn(),
    onInvitationClose: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvas }) => {
    const [filter] = canvas.getAllByRole("button", { name: /^Filter/ });
    await userEvent.click(filter);
    await userEvent.click(
      await within(
        await screen.findByRole("dialog", { name: "Filter" }),
      ).findByRole("button", { name: /^Anzeigen/ }),
    );
    await userEvent.click(
      await screen.findByRole("radio", { name: "Archiviert" }),
    );
    await expect(chooseArchived).toHaveBeenCalled();
    // The filter stays open for further choices until Escape closes it.
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Escape}");
    const [request] = canvas.getAllByRole("button", { name: /Carla/ });
    await userEvent.click(request);
    await expect(args.onSelect).toHaveBeenCalledWith("r-2");
  },
});

export const Selected = meta.story({
  args: {
    state: { ...loaded, selected: { kind: "request", request: ben } },
  },
  play: async ({ args }) => {
    // Each theme opens the request; the dark copy lies on top.
    const panel = within(
      (await screen.findAllByRole("dialog")).at(-1) ?? document.body,
    );
    await userEvent.click(panel.getByRole("button", { name: "Entscheiden" }));
    await expect(args.onReviewOpenChange).toHaveBeenCalledWith(true);
  },
});

export const Reviewing = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "request", request: ben },
      review: "open",
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [create] = await body.findAllByRole("radio", {
      name: /Neues Mitglied anlegen/,
    });
    await expect(create).toBeChecked();
    // Both themes open a panel; a press in one closes the other, so the
    // story uses the one opened last.
    const link = body
      .getAllByRole("radio", { name: /Mit Mitglied verknüpfen/ })
      .at(-1);
    await userEvent.click(link ?? document.body);
    await expect(args.onDecisionChange).toHaveBeenCalledWith("link");
    const submit = body.getAllByRole("button", { name: "Bestätigen" }).at(-1);
    await userEvent.click(submit ?? document.body);
    await expect(args.onDecide).toHaveBeenCalledTimes(1);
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
      toast: {
        kind: "created",
        key: "t-1",
        expiresAt: new Date(2026, 11, 29, 14, 5),
      },
    },
  },
  play: async ({ canvas }) => {
    for (const status of canvas.getAllByRole("status")) {
      await expect(status).toHaveTextContent(
        "Konto angelegt. Aktivierungs-E-Mail gesendet (Link gültig bis 29. Dezember 2026 um 14:05).",
      );
    }
  },
});

export const MainAddressMissingWarning = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "request", request: ben },
      review: "open",
      invitationMail: { kind: "unavailable", reason: "main-address-missing" },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [warning] = await body.findAllByText(
      /^Es wird keine E-Mail verschickt: Die Hauptadresse der Seite fehlt/,
    );
    await expect(warning).toBeVisible();
  },
});

export const MailNotConfiguredWarning = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "request", request: ben },
      review: "open",
      decision: "link",
      invitationMail: { kind: "unavailable", reason: "mail-not-configured" },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [warning] = await body.findAllByText(
      "Es wird keine E-Mail verschickt: Der E-Mail-Versand ist nicht eingerichtet.",
    );
    await expect(warning).toBeVisible();
  },
});

export const ArchivingNeedsNoMail = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "request", request: ben },
      review: "open",
      decision: "archive",
      invitationMail: { kind: "unavailable", reason: "mail-not-configured" },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await body.findAllByRole("radio", { name: /Archivieren/ });
    await expect(
      body.queryAllByText(/^Es wird keine E-Mail verschickt/),
    ).toHaveLength(0);
  },
});

export const InvitationNotDelivered = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      ...loaded,
      invitation: {
        kind: "not-sent",
        reason: "not-delivered",
        link: {
          kind: "shown",
          url: LINK,
          expiresAt: new Date(2026, 11, 29, 14, 5),
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [link] = await body.findAllByLabelText("Aktivierungslink");
    await expect(link).toHaveValue(LINK);
    await expect(link).toHaveAccessibleDescription(
      "Gültig bis 29. Dezember 2026 um 14:05, nur einmal verwendbar.",
    );
  },
});

export const InvitationWithoutMainAddress = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      ...loaded,
      invitation: {
        kind: "not-sent",
        reason: "main-address-missing",
        link: {
          kind: "shown",
          url: LINK,
          expiresAt: new Date(2026, 11, 29, 14, 5),
        },
      },
    },
  },
});

export const InvitationWithheld = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      ...loaded,
      invitation: {
        kind: "not-sent",
        reason: "mail-not-configured",
        link: { kind: "withheld" },
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [notice] = await body.findAllByText(
      "Ein Administrator kann einen Link ausstellen.",
    );
    await expect(notice).toBeVisible();
    await expect(body.queryAllByLabelText("Aktivierungslink")).toHaveLength(0);
    const done = body.getAllByRole("button", { name: "Fertig" }).at(-1);
    await userEvent.click(done ?? document.body);
    await expect(args.onInvitationClose).toHaveBeenCalled();
  },
});

export const InvitationNotIssued = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      ...loaded,
      invitation: {
        kind: "not-sent",
        reason: "not-issued",
        link: { kind: "withheld" },
      },
    },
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
    // Each theme copy stacks the confirmation over its record panel, and
    // the two stacks pull the focus from each other, so the story presses
    // the topmost one; the confirm dialog's own stories check its focus.
    const body = within(canvasElement.ownerDocument.body);
    const confirm = within(
      body.getAllByRole("alertdialog").at(-1) ?? document.body,
    );
    await userEvent.click(confirm.getByRole("button", { name: "Abbrechen" }));
    await expect(args.onArchiveCancel).toHaveBeenCalled();
  },
});

export const Deciding = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "request", request: ben },
      review: "open",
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
      review: "open",
      decision: "link",
      memberChoice: "m-2",
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [member] = await body.findAllByRole("combobox", {
      name: "Mitglied",
    });
    await expect(member).toHaveValue("m-2");
    await userEvent.selectOptions(member, "m-1");
    await expect(args.onMemberChange).toHaveBeenCalledWith("m-1");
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
  play: async () => {
    for (const alert of screen.getAllByRole("alert")) {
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
      review: "open",
      members: [],
      memberChoice: "",
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const link of await body.findAllByRole("radio", {
      name: /Mit Mitglied verknüpfen/,
    })) {
      await expect(link).toBeDisabled();
    }
  },
});

const archived: RequestsState = {
  ...loaded,
  filter: { shown: "archived", order: "newest" },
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
  play: async ({ args }) => {
    for (const badge of screen.getAllByText("Archiviert am")) {
      await expect(badge).toBeVisible();
    }
    await expect(
      screen.queryAllByRole("button", { name: "Entscheiden" }),
    ).toHaveLength(0);
    await expect(
      screen.queryAllByRole("combobox", { name: "Mitglied" }),
    ).toHaveLength(0);
    const panel = within(screen.getAllByRole("dialog").at(-1) ?? document.body);
    await userEvent.click(
      panel.getByRole("button", { name: "Wiederherstellen" }),
    );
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
  play: async () => {
    for (const text of screen.getAllByText(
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
