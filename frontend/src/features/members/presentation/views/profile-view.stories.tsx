import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { type ProfileState, ProfileView } from "./profile-view";

const viewing: ProfileState = {
  kind: "loaded",
  name: "Bernd Bauer",
  status: { kind: "named", name: "Bursch" },
  action: { kind: "edit" },
};

const meta = preview.meta({
  title: "Features/Members/Profile",
  component: ProfileView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: viewing,
    sections: (
      <OrgDataSection
        title="Kartellverband"
        rows={[{ label: "KV-Nummer", value: "B1234" }]}
      />
    ),
    onEdit: fn(),
    onDone: fn(),
  },
});

export const Viewing = meta.story({
  play: async ({ args, canvas }) => {
    await expect(canvas.getAllByText("Bursch")[0]).toBeVisible();
    const [edit] = canvas.getAllByRole("button", { name: "Profil bearbeiten" });
    await userEvent.click(edit as HTMLElement);
    await expect(args.onEdit).toHaveBeenCalledTimes(1);
  },
});

export const Editing = meta.story({
  args: { state: { ...viewing, action: { kind: "done" } } },
  play: async ({ args, canvas }) => {
    const [done] = canvas.getAllByRole("button", { name: "Fertig" });
    await userEvent.click(done as HTMLElement);
    await expect(args.onDone).toHaveBeenCalledTimes(1);
  },
});

export const ReadOnly = meta.story({
  args: {
    state: { ...viewing, status: { kind: "none" }, action: { kind: "none" } },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Ohne Status")[0]).toBeVisible();
    await expect(
      canvas.queryAllByRole("button", { name: "Profil bearbeiten" }),
    ).toHaveLength(0);
  },
});

export const NoOwnMember = meta.story({
  args: { state: { kind: "no-own-member" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Kein Mitglied verknüpft")[0],
    ).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { state: { kind: "loading" } },
});

export const LoadFailed = meta.story({
  args: { state: { kind: "failed" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Daten konnten nicht geladen werden.")[0],
    ).toBeVisible();
  },
});
