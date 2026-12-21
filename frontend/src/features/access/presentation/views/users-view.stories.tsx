import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type UserEntry, type UsersState, UsersView } from "./users-view";

const anna: UserEntry = {
  id: "u-1",
  displayName: "Anna",
  email: "anna@verein.example",
  administrator: true,
  blocked: false,
  groups: [
    { name: "Anna Muster", kind: "Mitglied" },
    { name: "Bursch", kind: "Status" },
    { name: "Senior", kind: "Charge oder Amt" },
  ],
  permissions: ["access.users.manage", "members.edit"],
  standing: "administrator",
};

const ben: UserEntry = {
  id: "u-2",
  displayName: "Ben",
  email: "ben@verein.example",
  administrator: false,
  blocked: true,
  groups: [],
  permissions: [],
  standing: "blocked",
};

const loaded: UsersState = {
  list: {
    kind: "loaded",
    users: [
      anna,
      ben,
      { ...ben, id: "u-3", displayName: "Carla", standing: "no-password" },
      { ...ben, id: "u-4", displayName: "David", standing: "active" },
    ],
  },
  selected: { kind: "none" },
  notice: "none",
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
    onSelect: fn(),
    onToggleAdministrator: fn(),
    onToggleBlocked: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvas }) => {
    const [user] = canvas.getAllByRole("button", { name: /Ben/ });
    await userEvent.click(user);
    await expect(args.onSelect).toHaveBeenCalledWith("u-2");
  },
});

export const Administrator = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: anna },
      notice: "last-administrator",
    },
  },
  play: async ({ args, canvas }) => {
    const [revoke] = canvas.getAllByRole("button", {
      name: "Administrator entziehen",
    });
    await userEvent.click(revoke);
    await expect(args.onToggleAdministrator).toHaveBeenCalledTimes(1);
    const [groups] = canvas.getAllByRole("region", { name: "Gruppen" });
    await expect(groups).toHaveTextContent(
      "Anna MusterMitgliedBurschStatusSeniorCharge oder Amt",
    );
    const [permissions] = canvas.getAllByRole("region", { name: "Rechte" });
    await expect(permissions).toHaveTextContent(
      "access.users.managemembers.edit",
    );
  },
});

export const Blocked = meta.story({
  args: {
    state: {
      ...loaded,
      selected: { kind: "user", user: ben },
      notice: "saved",
    },
  },
});

export const Loading = meta.story({
  args: { state: { ...loaded, list: { kind: "loading" }, notice: "refused" } },
});

export const Failed = meta.story({
  args: { state: { ...loaded, list: { kind: "failed" }, notice: "failed" } },
});
