import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import type { DateItem } from "./date-details-view";
import type { DateEditorState } from "./date-editor-view";
import { DatePanelView } from "./date-panel-view";
import type { Participation, SignUpOffer } from "./participants-view";

const stiftungsfest: DateItem = {
  name: "125. Stiftungsfest",
  start: { year: 2027, month: 5, day: 15, weekday: 6, hour: 19, minute: 0 },
  isAllDay: false,
  hostName: "KStV Rheno-Palatia Köln",
  location: "Festsaal am Rheinufer",
  dressCode: "Vollwichs",
  isCancelled: false,
};

const editor: DateEditorState = {
  dialog: { kind: "none" },
  notice: "none",
  saved: { kind: "none" },
  busy: "enabled",
};

const participation = (
  offer: SignUpOffer,
  isManaged = false,
  isCancelled = false,
): Participation => ({
  state: {
    kind: "shown",
    offer,
    offerState: "enabled",
    people: [
      {
        memberId: "m-1",
        name: "Bernd Bauer",
        href: "#bernd",
        isOwn: offer === "sign-off",
        isRemovable: isManaged && offer !== "sign-off",
        removeState: "enabled",
      },
      {
        memberId: "m-2",
        name: "Anton Lehmann",
        href: "#anton",
        isOwn: false,
        isRemovable: isManaged,
        removeState: "enabled",
      },
    ],
    isCancelled,
    canAdd: isManaged && !isCancelled,
    notice: "none",
    dialog: { kind: "closed" },
  },
  onSignUp: fn(),
  onSignOff: fn(),
  onRemove: fn(),
  onAdd: fn(),
  onQueryChange: fn(),
  onChosenChange: fn(),
  onSubmit: fn(),
  onClose: fn(),
});

const unknown: Participation = {
  ...participation("none"),
  state: { kind: "none" },
};

const meta = preview.meta({
  title: "Features/Chargieren/DatePanel",
  component: DatePanelView,
  parameters: { overlay: true, screenshot: { widths: [390, 1280] } },
  args: {
    href: "/app/chargieren/2027-05-15-125-stiftungsfest",
    state: { kind: "loaded", date: stiftungsfest },
    hostMark: {
      kind: "band",
      href: "#rheno-palatia",
      parts: [
        { units: 1, colour: "#d4a017" },
        { units: 9, colour: "#1f4e9c" },
        { units: 9, colour: "#ffffff" },
        { units: 9, colour: "#d4a017" },
      ],
      text: "Blau-Weiß-Gold mit goldener Perkussion",
    },
    management: { kind: "none" },
    participation: participation("sign-up"),
    onClose: fn(),
    onOpenPage: fn(),
    onEdit: fn(),
    onDelete: fn(),
    onFormChange: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

/** Who only sees Chargiertermine is offered no change but to sign up. */
export const Viewer = meta.story({
  play: async ({ args, canvasElement }) => {
    const panel = topmost(canvasElement);
    await expect(panel.getByText("Sa, 15.05.2027, 19 Uhr s.t.")).toBeVisible();
    await expect(
      panel.getByRole("link", { name: /KStV Rheno-Palatia Köln/ }),
    ).toHaveAttribute("href", "#rheno-palatia");
    await expect(
      panel.queryByRole("button", { name: "Bearbeiten" }),
    ).toBeNull();
    await expect(panel.queryByRole("button", { name: /^Aktionen/ })).toBeNull();
    await expect(
      panel.getByRole("heading", { name: "Chargenabordnung (2)" }),
    ).toBeVisible();
    await userEvent.click(
      panel.getByRole("button", { name: "Ich chargiere mit" }),
    );
    await expect(args.participation.onSignUp).toHaveBeenCalledTimes(1);
    await userEvent.click(panel.getByRole("button", { name: "Seite öffnen" }));
    await expect(args.onOpenPage).toHaveBeenCalledTimes(1);
    await userEvent.click(panel.getByRole("button", { name: "Schließen" }));
    await expect(args.onClose).toHaveBeenCalledTimes(1);
  },
});

export const Manager = meta.story({
  args: {
    management: { kind: "manage", editor },
    participation: participation("sign-up", true),
  },
  play: async ({ args, canvasElement }) => {
    const panel = topmost(canvasElement);
    await userEvent.click(panel.getByRole("button", { name: "Bearbeiten" }));
    await expect(args.onEdit).toHaveBeenCalledTimes(1);
    await userEvent.click(
      panel.getByRole("button", { name: "Aktionen für 125. Stiftungsfest" }),
    );
    await userEvent.click(
      await within(canvasElement.ownerDocument.body).findByRole("menuitem", {
        name: "Löschen",
      }),
    );
    await expect(args.onDelete).toHaveBeenCalledTimes(1);
  },
});

export const SignedUp = meta.story({
  args: {
    management: { kind: "manage", editor },
    participation: participation("sign-off", true),
  },
  play: async ({ args, canvasElement }) => {
    const panel = topmost(canvasElement);
    await expect(
      panel.queryByRole("button", { name: "Ich chargiere mit" }),
    ).toBeNull();
    await expect(
      panel.getByRole("button", { name: "Bearbeiten" }),
    ).toBeVisible();
    await userEvent.click(panel.getByRole("button", { name: "Abmelden" }));
    await expect(args.participation.onSignOff).toHaveBeenCalledTimes(1);
  },
});

export const Cancelled = meta.story({
  args: {
    state: { kind: "loaded", date: { ...stiftungsfest, isCancelled: true } },
    participation: participation("none", false, true),
  },
  play: async ({ canvasElement }) => {
    await expect(
      topmost(canvasElement).getByText(
        "Abgesagt. Der Termin und seine Chargenabordnung bleiben sichtbar.",
      ),
    ).toBeVisible();
  },
});

export const DeleteFailed = meta.story({
  args: {
    management: { kind: "manage", editor: { ...editor, notice: "failed" } },
  },
  play: async ({ canvasElement }) => {
    await expect(topmost(canvasElement).getByRole("alert")).toHaveTextContent(
      "Das hat gerade nicht geklappt.",
    );
  },
});

export const Loading = meta.story({
  args: { state: { kind: "loading" }, participation: unknown },
  play: async ({ canvasElement }) => {
    await expect(
      topmost(canvasElement).getByRole("heading", { name: "Wird geladen …" }),
    ).toBeVisible();
  },
});

export const Failed = meta.story({
  args: { state: { kind: "failed" }, participation: unknown },
  play: async ({ canvasElement }) => {
    await expect(topmost(canvasElement).getByRole("alert")).toHaveTextContent(
      "Die Daten konnten nicht geladen werden.",
    );
  },
});

/** Each theme opens its own panel; only the one opened last takes input. */
function topmost(canvasElement: HTMLElement): ReturnType<typeof within> {
  const body = canvasElement.ownerDocument.body;
  return within(within(body).queryAllByRole("dialog").at(-1) ?? body);
}
