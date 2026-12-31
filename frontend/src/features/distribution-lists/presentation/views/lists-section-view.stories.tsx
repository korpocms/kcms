import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type ListsSectionRow,
  type ListsSectionState,
  ListsSectionView,
} from "./lists-section-view";

const row = (
  name: string,
  standing: ListsSectionRow["standing"],
  description?: string,
): ListsSectionRow => ({ id: name, name, description, standing });

const own: ListsSectionState = {
  section: {
    kind: "loaded",
    rows: [
      row(
        "Aktivenpost",
        { kind: "text", text: "own-on" },
        "Neuigkeiten aus dem Alltag der Aktivitas.",
      ),
      row("Bierkasse", { kind: "text", text: "own-off-by-hand" }),
      row("Hannover", { kind: "switch", isOn: false }),
      row(
        "Zeitung digital",
        { kind: "switch", isOn: true },
        "Semesterzeitung als PDF per Mail statt gedruckt per Post.",
      ),
    ],
  },
  notice: "none",
  toast: { kind: "none" },
};

const meta = preview.meta({
  title: "Features/DistributionLists/ProfileSection",
  component: ListsSectionView,
  parameters: {
    layout: "padded",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: { state: own, onSwitch: fn() },
});

export const Own = meta.story({
  play: async ({ args, canvas }) => {
    const [join] = canvas.getAllByRole("switch", { name: "Hannover" });
    await expect(join).not.toBeChecked();
    await userEvent.click(join as HTMLElement);
    await expect(args.onSwitch).toHaveBeenCalledWith("Hannover", true);
    const [leave] = canvas.getAllByRole("switch", { name: "Zeitung digital" });
    await expect(leave).toBeChecked();
    await userEvent.click(leave as HTMLElement);
    await expect(args.onSwitch).toHaveBeenCalledWith("Zeitung digital", false);
    await expect(
      canvas.queryAllByRole("switch", { name: /Aktivenpost|Bierkasse/ }),
    ).toHaveLength(0);
    await expect(
      canvas.getAllByText("Du bist auf diesem Verteiler.")[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByText(
        "Du bist nicht auf diesem Verteiler. Er wird von der Verwaltung gepflegt.",
      )[0],
    ).toBeVisible();
  },
});

export const OwnWithoutSwitches = meta.story({
  args: {
    state: {
      ...own,
      section: {
        kind: "loaded",
        rows: [
          row("Aktivenpost", { kind: "text", text: "own-on" }),
          row("Bierkasse", { kind: "text", text: "own-on-by-hand" }),
          row("Hannover", { kind: "text", text: "own-off" }),
        ],
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("switch")).toHaveLength(0);
  },
});

export const OfAnotherMember = meta.story({
  args: {
    state: {
      ...own,
      section: {
        kind: "loaded",
        rows: [
          row("Aktivenpost", { kind: "text", text: "other-on" }),
          row("Bierkasse", { kind: "text", text: "other-on-by-hand" }),
          row("Entwickler", { kind: "text", text: "other-off-by-hand" }),
          row("Hannover", { kind: "text", text: "other-off" }),
        ],
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("switch")).toHaveLength(0);
    await expect(
      canvas.getAllByText("Ist auf diesem Verteiler.")[0],
    ).toBeVisible();
  },
});

export const Outdated = meta.story({
  args: { state: { ...own, notice: "outdated" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(/nicht mehr selbst ändern/)[0],
    ).toBeVisible();
  },
});

export const SaveFailed = meta.story({
  args: { state: { ...own, notice: "failed" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      )[0],
    ).toBeVisible();
  },
});

export const Saved = meta.story({
  args: { state: { ...own, toast: { kind: "saved", key: 1 } } },
});

export const Loading = meta.story({
  args: { state: { ...own, section: { kind: "loading" } } },
});

export const LoadFailed = meta.story({
  args: { state: { ...own, section: { kind: "failed" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Verteiler konnten nicht geladen werden.")[0],
    ).toBeVisible();
  },
});

export const Hidden = meta.story({
  args: { state: { ...own, section: { kind: "hidden" } } },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByText("Verteiler")).toHaveLength(0);
  },
});
