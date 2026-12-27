import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  USER_STANDINGS,
  type UserEntry,
  type UsersState,
  UsersView,
} from "./users-view";

const chooseStandings = fn();

const anna: UserEntry = {
  id: "u-1",
  displayName: "Anna",
  email: "anna@verein.example",
  administrator: true,
  canAdminister: true,
  blocked: false,
  hasPassword: true,
  groups: [
    { name: "Anna Muster", kind: "Mitglied" },
    { name: "Bursch", kind: "Status" },
    { name: "Senior", kind: "Funktion" },
  ],
  permissions: ["access.users.manage", "members.edit"],
  standing: "administrator",
};

const ben: UserEntry = {
  id: "u-2",
  displayName: "Ben",
  email: "ben@verein.example",
  administrator: false,
  canAdminister: true,
  blocked: true,
  hasPassword: true,
  groups: [],
  permissions: [],
  standing: "blocked",
};

const loaded: UsersState = {
  filterSections: [
    {
      kind: "multi",
      id: "standing",
      selectedIds: USER_STANDINGS,
      defaultIds: USER_STANDINGS,
      isSet: false,
      onUnset: fn(),
      onChange: chooseStandings,
      options: USER_STANDINGS.map((id) => ({ id })),
    },
  ],
  list: {
    kind: "loaded",
    users: [
      anna,
      ben,
      {
        ...ben,
        id: "u-3",
        displayName: "Carla",
        blocked: false,
        hasPassword: false,
        standing: "no-password",
      },
      {
        ...ben,
        id: "u-4",
        displayName: "David",
        blocked: false,
        standing: "active",
      },
    ],
  },
  selected: { kind: "none" },
  notice: "none",
  confirm: "none",
  toast: { kind: "none" },
  busy: "enabled",
  linkIssue: "not-allowed",
  linkDialog: { kind: "closed" },
  invitation: "not-allowed",
  invitationDialog: { kind: "closed" },
};

const carla: UserEntry = {
  ...ben,
  id: "u-3",
  displayName: "Carla",
  email: "carla@verein.example",
  blocked: false,
  hasPassword: false,
  standing: "no-password",
};

const meta = preview.meta({
  title: "Features/Access/Users",
  component: UsersView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    administers: true,
    onSelect: fn(),
    onDetailClose: fn(),
    onFilterReset: fn(),
    onRequest: fn(),
    onConfirm: fn(),
    onCancel: fn(),
    onLinkOpen: fn(),
    onLinkDeliveryChange: fn(),
    onLinkIssue: fn(),
    onLinkClose: fn(),
    onInvitationOpen: fn(),
    onInvitationSend: fn(),
    onInvitationClose: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvasElement }) => {
    const canvas = topmost(canvasElement);
    const [user] = canvas.getAllByRole("row", { name: /Ben/ });
    await userEvent.click(user);
    await expect(args.onSelect).toHaveBeenCalledWith("u-2");
    const [anna] = canvas.getAllByRole("row", { name: /Anna/ });
    await expect(anna).toHaveTextContent("anna@verein.example");
    await expect(within(anna).getAllByText("Administrator")).toHaveLength(1);
    await expect(canvas.getAllByText("Einladung offen")).toHaveLength(2);
    const [filter] = canvas.getAllByRole("button", { name: /^Filter/ });
    await userEvent.click(filter);
    await userEvent.click(
      await within(
        await screen.findByRole("dialog", { name: "Filter" }),
      ).findByRole("button", { name: /^Stand/ }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "nur Gesperrt" }),
    );
    await expect(chooseStandings).toHaveBeenCalledWith(["blocked"]);
  },
});

export const Administrator = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: anna },
      toast: {
        kind: "saved",
        key: "1",
        change: "administrator-granted",
        name: "Anna",
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const canvas = topmost(canvasElement);
    const [revoke] = canvas.getAllByRole("button", { name: "Entziehen" });
    await userEvent.click(revoke);
    await expect(args.onRequest).toHaveBeenCalledWith("administrator-revoked");
    const [block] = canvas.getAllByRole("button", { name: "Sperren" });
    await userEvent.click(block);
    await expect(args.onRequest).toHaveBeenCalledWith("blocked");
    const [groups] = canvas.getAllByRole("list", { name: "Gruppen" });
    await expect(groups).toHaveTextContent(
      "Anna MusterMitgliedBurschStatusSeniorFunktion",
    );
    const [permissions] = canvas.getAllByRole("list", { name: "Rechte" });
    await expect(permissions).toHaveTextContent(
      "access.users.managemembers.edit",
    );
  },
});

export const OwnAccount = meta.story({
  args: {
    state: {
      ...loaded,
      selected: {
        kind: "user",
        user: { ...anna, canAdminister: false },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = topmost(canvasElement);
    const [revoke] = canvas.getAllByRole("button", { name: "Entziehen" });
    await expect(revoke).toHaveAttribute("aria-disabled", "true");
    const [block] = canvas.getAllByRole("button", { name: "Sperren" });
    await expect(block).toHaveAttribute("aria-disabled", "true");
    await userEvent.hover(revoke);
    await expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Dein eigenes Konto kann nur ein anderer Administrator sperren oder ihm die Administratorrechte entziehen.",
    );
  },
});

export const AccountManager = meta.story({
  args: {
    administers: false,
    state: { ...loaded, selected: { kind: "user", user: anna } },
  },
  play: async ({ canvasElement }) => {
    const canvas = topmost(canvasElement);
    await expect(canvas.getAllByRole("list", { name: "Rechte" })).toHaveLength(
      1,
    );
    await expect(
      canvas.queryAllByRole("button", { name: "Sperren" }),
    ).toHaveLength(0);
  },
});

export const ConfirmRevoke = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: anna },
      confirm: "administrator-revoked",
    },
  },
  play: async ({ args, canvasElement }) => {
    const [dialog] = within(canvasElement.ownerDocument.body).getAllByRole(
      "alertdialog",
    );
    const [confirm] = within(dialog).getAllByRole("button", {
      name: "Entziehen",
    });
    await userEvent.click(confirm);
    await expect(args.onConfirm).toHaveBeenCalledTimes(1);
  },
});

export const ConfirmBlock = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: { ...anna, administrator: false } },
      confirm: "blocked",
      busy: "pending",
    },
  },
});

export const Blocked = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: ben },
      notice: "last-administrator",
      toast: { kind: "saved", key: "2", change: "blocked", name: "Ben" },
    },
  },
  play: async ({ args, canvasElement }) => {
    const canvas = topmost(canvasElement);
    const [grant] = canvas.getAllByRole("button", { name: "Vergeben" });
    await userEvent.click(grant);
    await expect(args.onRequest).toHaveBeenCalledWith("administrator-granted");
    const [unblock] = canvas.getAllByRole("button", { name: "Entsperren" });
    await userEvent.click(unblock);
    await expect(args.onRequest).toHaveBeenCalledWith("unblocked");
  },
});

export const ConfirmGrant = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: ben },
      confirm: "administrator-granted",
    },
  },
});

export const ConfirmUnblock = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: ben },
      confirm: "unblocked",
    },
  },
});

export const Refused = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: ben },
      notice: "refused",
      busy: "disabled",
      toast: { kind: "saved", key: "3", change: "unblocked", name: "Ben" },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = topmost(canvasElement);
    const [unblock] = canvas.getAllByRole("button", { name: "Entsperren" });
    await expect(unblock).toBeDisabled();
  },
});

export const ChangeFailed = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: anna },
      notice: "failed",
      toast: {
        kind: "saved",
        key: "4",
        change: "administrator-revoked",
        name: "Anna",
      },
    },
  },
});

export const Loading = meta.story({
  args: { state: { ...loaded, list: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...loaded, list: { kind: "failed" } } },
});

export const Empty = meta.story({
  args: { state: { ...loaded, list: { kind: "loaded", users: [] } } },
});

export const PasswordLinkAction = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: carla },
      linkIssue: "allowed",
    },
  },
  play: async ({ args, canvasElement }) => {
    const canvas = topmost(canvasElement);
    const [action] = canvas.getAllByRole("button", {
      name: "Passwort-Link erstellen",
    });
    await userEvent.click(action);
    await expect(args.onLinkOpen).toHaveBeenCalledTimes(1);
  },
});

export const PasswordLinkChoice = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: carla },
      linkIssue: "allowed",
      linkDialog: {
        kind: "choosing",
        delivery: "show",
        mail: { kind: "unavailable", reason: "mail-not-configured" },
        busy: "enabled",
        notice: "none",
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = lastDialog(canvasElement);
    await expect(dialog).toHaveTextContent("Carla hat noch kein Passwort.");
    const [mail] = within(dialog).getAllByRole("radio", {
      name: /Per E-Mail senden/,
    });
    await expect(mail).toBeDisabled();
    const [show] = within(dialog).getAllByRole("radio", {
      name: /Link anzeigen/,
    });
    await expect(show).toBeChecked();
    const [submit] = within(dialog).getAllByRole("button", {
      name: "Link erstellen",
    });
    await userEvent.click(submit);
    await expect(args.onLinkIssue).toHaveBeenCalledTimes(1);
  },
});

export const PasswordLinkResetMailAvailable = meta.story({
  args: {
    state: {
      ...loaded,
      selected: {
        kind: "user",
        user: { ...ben, blocked: false, standing: "active" },
      },
      linkIssue: "allowed",
      linkDialog: {
        kind: "choosing",
        delivery: "mail",
        mail: { kind: "available" },
        busy: "enabled",
        notice: "none",
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = lastDialog(canvasElement);
    await expect(dialog).toHaveTextContent(
      "Das bisherige Passwort gilt weiter, bis der Link verwendet wird.",
    );
    const [show] = within(dialog).getAllByRole("radio", {
      name: /Link anzeigen/,
    });
    await userEvent.click(show);
    await expect(args.onLinkDeliveryChange).toHaveBeenCalledWith("show");
  },
});

export const PasswordLinkFailed = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: carla },
      linkIssue: "allowed",
      linkDialog: {
        kind: "choosing",
        delivery: "show",
        mail: { kind: "unavailable", reason: "mail-not-configured" },
        busy: "enabled",
        notice: "failed",
      },
    },
  },
});

export const PasswordLinkShown = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: carla },
      linkIssue: "allowed",
      linkDialog: {
        kind: "shown",
        url: "https://verein.example/app/password#q3Vh8m1lG0bR4xY7nT2pK9sW5cJ6dF1aE3uZ8oI4vNc",
        expiresAt: new Date("2026-12-29T13:05:00Z"),
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = lastDialog(canvasElement);
    const [link] = within(dialog).getAllByLabelText("Link");
    await expect(link).toHaveValue(
      "https://verein.example/app/password#q3Vh8m1lG0bR4xY7nT2pK9sW5cJ6dF1aE3uZ8oI4vNc",
    );
    await expect(link).toHaveAccessibleDescription(
      /^Gültig bis .*, nur einmal verwendbar\.$/,
    );
    const [done] = within(dialog).getAllByRole("button", { name: "Fertig" });
    await userEvent.click(done);
    await expect(args.onLinkClose).toHaveBeenCalledTimes(1);
  },
});

export const PasswordLinkMainAddressMissing = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: carla },
      linkIssue: "allowed",
      linkDialog: {
        kind: "choosing",
        delivery: "show",
        mail: { kind: "unavailable", reason: "main-address-missing" },
        busy: "enabled",
        notice: "none",
      },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = lastDialog(canvasElement);
    const [mail] = within(dialog).getAllByRole("radio", {
      name: /Per E-Mail senden/,
    });
    await expect(mail).toBeDisabled();
    await expect(dialog).toHaveTextContent(
      "Die Hauptadresse der Seite fehlt noch",
    );
  },
});

export const PasswordLinkMailed = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: carla },
      linkIssue: "allowed",
      linkDialog: {
        kind: "mailed",
        expiresAt: new Date("2026-12-29T13:05:00Z"),
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = lastDialog(canvasElement);
    await expect(dialog).toHaveTextContent(
      /per E-Mail an carla@verein\.example unterwegs\. Gültig bis /,
    );
    await expect(within(dialog).queryAllByLabelText("Link")).toHaveLength(0);
    const [done] = within(dialog).getAllByRole("button", { name: "Fertig" });
    await userEvent.click(done);
    await expect(args.onLinkClose).toHaveBeenCalledTimes(1);
  },
});

export const PasswordLinkMailFailed = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: carla },
      linkIssue: "allowed",
      linkDialog: {
        kind: "mail-failed",
        reason: "not-delivered",
        url: "https://verein.example/app/password#q3Vh8m1lG0bR4xY7nT2pK9sW5cJ6dF1aE3uZ8oI4vNc",
        expiresAt: new Date("2026-12-29T13:05:00Z"),
      },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = lastDialog(canvasElement);
    await expect(dialog).toHaveTextContent(
      "Die E-Mail konnte nicht zugestellt werden",
    );
    const [link] = within(dialog).getAllByLabelText("Link");
    await expect(link).toHaveValue(
      "https://verein.example/app/password#q3Vh8m1lG0bR4xY7nT2pK9sW5cJ6dF1aE3uZ8oI4vNc",
    );
  },
});

export const InvitationOpen = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: carla },
      invitation: "allowed",
    },
  },
  play: async ({ args, canvasElement }) => {
    const canvas = topmost(canvasElement);
    const [action] = canvas.getAllByRole("button", {
      name: "Einladung erneut senden",
    });
    await userEvent.click(action);
    await expect(args.onInvitationOpen).toHaveBeenCalledTimes(1);
  },
});

export const InvitationConfirm = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: carla },
      invitation: "allowed",
      invitationDialog: { kind: "confirming", busy: "enabled", notice: "none" },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = lastDialog(canvasElement);
    await expect(dialog).toHaveTextContent(
      "Carla bekommt per E-Mail an carla@verein.example einen neuen Link",
    );
    const [send] = within(dialog).getAllByRole("button", { name: "Senden" });
    await userEvent.click(send);
    await expect(args.onInvitationSend).toHaveBeenCalledTimes(1);
  },
});

export const InvitationRefused = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: carla },
      invitation: "allowed",
      invitationDialog: {
        kind: "confirming",
        busy: "disabled",
        notice: "has-password",
      },
    },
  },
});

export const InvitationSent = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: carla },
      invitation: "allowed",
      invitationDialog: {
        kind: "sent",
        expiresAt: new Date("2026-12-29T13:05:00Z"),
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = lastDialog(canvasElement);
    await expect(dialog).toHaveTextContent(
      /an carla@verein\.example unterwegs\. Der Link ist gültig bis /,
    );
    const [done] = within(dialog).getAllByRole("button", { name: "Fertig" });
    await userEvent.click(done);
    await expect(args.onInvitationClose).toHaveBeenCalledTimes(1);
  },
});

export const InvitationFailedWithLink = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: carla },
      invitation: "allowed",
      invitationDialog: {
        kind: "not-sent",
        reason: "not-delivered",
        link: {
          kind: "shown",
          url: "https://verein.example/app/password#q3Vh8m1lG0bR4xY7nT2pK9sW5cJ6dF1aE3uZ8oI4vNc",
          expiresAt: new Date("2026-12-29T13:05:00Z"),
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = lastDialog(canvasElement);
    await expect(dialog).toHaveTextContent(
      "Die E-Mail konnte nicht zugestellt werden",
    );
    const [link] = within(dialog).getAllByLabelText("Link");
    await expect(link).toHaveAccessibleDescription(
      /^Gültig bis .*, nur einmal verwendbar\.$/,
    );
  },
});

export const InvitationUnavailableWithoutLink = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: carla },
      invitation: "allowed",
      invitationDialog: {
        kind: "not-sent",
        reason: "main-address-missing",
        link: { kind: "withheld" },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = lastDialog(canvasElement);
    await expect(dialog).toHaveTextContent("Die Hauptadresse der Seite fehlt");
    await expect(dialog).toHaveTextContent(
      "Ein Administrator kann einen Link ausstellen.",
    );
    await expect(within(dialog).queryAllByLabelText("Link")).toHaveLength(0);
  },
});

/**
 * Both themes open a dialog; a press in one closes the other, so the
 * stories use the one opened last.
 */
function lastDialog(canvasElement: HTMLElement): HTMLElement {
  const dialog = within(canvasElement.ownerDocument.body)
    .getAllByRole("dialog")
    .at(-1);
  if (dialog === undefined) {
    throw new Error("No dialog is open.");
  }
  return dialog;
}

/**
 * The side panel opens outside the story canvas, once per theme; only the
 * dialog opened last takes input. Without one, the whole page.
 */
function topmost(canvasElement: HTMLElement): ReturnType<typeof within> {
  const body = canvasElement.ownerDocument.body;
  return within(within(body).queryAllByRole("dialog").at(-1) ?? body);
}
