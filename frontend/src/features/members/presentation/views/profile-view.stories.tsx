import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { type ProfileState, ProfileView } from "./profile-view";

const viewing: ProfileState = {
  kind: "loaded",
  name: "Bernd Bauer",
  status: { kind: "named", name: "Bursch" },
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
    onBack: fn(),
    sections: (
      <OrgDataSection
        title="Kartellverband"
        rows={[{ label: "KV-Nummer", value: "B1234" }]}
        action={{ label: "Bearbeiten", onPress: () => {} }}
      />
    ),
  },
});

export const Loaded = meta.story({
  play: async ({ args, canvas }) => {
    const [back] = canvas.getAllByRole("button", {
      name: "Zurück zu Personen",
    });
    await userEvent.click(back as HTMLElement);
    await expect(args.onBack).toHaveBeenCalledTimes(1);
    await expect(canvas.getAllByText("Bursch")[0]).toBeVisible();
    await expect(
      canvas.getAllByRole("button", { name: "Bearbeiten" })[0],
    ).toBeVisible();
  },
});

export const WithoutStatus = meta.story({
  args: { state: { ...viewing, status: { kind: "none" } } },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Ohne Status")[0]).toBeVisible();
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

export const NotFound = meta.story({
  args: { state: { kind: "not-found" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Seite nicht gefunden" })[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByRole("button", { name: "Zurück zu Personen" })[0],
    ).toBeVisible();
  },
});
