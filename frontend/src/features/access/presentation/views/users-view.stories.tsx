import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type UserEntry, type UsersState, UsersView } from "./users-view";

const anna: UserEntry = {
  id: "u-1",
  displayName: "Anna",
  email: "anna@verein.example",
  administrator: true,
  canAdminister: true,
  blocked: false,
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
  groups: [],
  permissions: [],
  standing: "blocked",
};

const loaded: UsersState = {
  filter: { standing: "all" },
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
    navigation: null,
    administers: true,
    onSelect: fn(),
    onFilterChange: fn(),
    onRequest: fn(),
    onConfirm: fn(),
    onCancel: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvas }) => {
    const [user] = canvas.getAllByRole("button", { name: /Ben/ });
    await userEvent.click(user);
    await expect(args.onSelect).toHaveBeenCalledWith("u-2");
    const [anna] = canvas.getAllByRole("button", { name: /Anna/ });
    await expect(anna).toHaveTextContent("anna@verein.example");
    await expect(within(anna).getAllByText("Administrator")).toHaveLength(1);
    await expect(canvas.getAllByText("Noch ohne Passwort")).toHaveLength(2);
    const [filter] = canvas.getAllByRole("button", { name: /^Filter/ });
    await userEvent.click(filter);
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Gesperrt" }),
    );
    await expect(args.onFilterChange).toHaveBeenCalledWith({
      standing: "blocked",
    });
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
  play: async ({ args, canvas }) => {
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
  play: async ({ canvas }) => {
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
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("list", { name: "Rechte" })).toHaveLength(
      2,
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
  play: async ({ args, canvas }) => {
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
  play: async ({ canvas }) => {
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
