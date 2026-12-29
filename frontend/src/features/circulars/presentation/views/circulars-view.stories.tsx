import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type CircularForm,
  CircularsView,
  type CircularsState,
} from "./circulars-view";

const empty: CircularForm = {
  mail: "configured",
  reply: { kind: "address", address: "max@example.org" },
  authorName: "Max Muster",
  statuses: [
    { id: "fux", name: "Fux", memberCount: 6 },
    { id: "bursch", name: "Bursch aktiv", memberCount: 17 },
    { id: "inaktiv", name: "Bursch inaktiv", memberCount: 9 },
    { id: "ah", name: "Alter Herr", memberCount: 52 },
  ],
  chosen: [],
  peopleCount: 0,
  subject: "",
  body: "",
  attachments: [],
  maxFiles: 10,
  maxTotalBytes: 10_485_760,
  attachmentNotice: { kind: "none" },
  editing: "enabled",
  missing: { kind: "some", parts: ["recipients", "subject", "body"] },
  send: "disabled",
  result: { kind: "none" },
  confirmation: { kind: "closed" },
};

const filled: CircularForm = {
  ...empty,
  chosen: ["bursch", "ah"],
  peopleCount: 69,
  subject: "Einladung zum Stiftungsfest",
  body: "Liebe Bundesbrüder,\n\nzum Stiftungsfest am 14. Juni laden wir herzlich ein. Das Programm hängt an.\n\nMit bundesbrüderlichen Grüßen\nMax",
  attachments: [
    { key: "1", name: "Programm.pdf", size: 245_760 },
    { key: "2", name: "Anfahrt.png", size: 3_145_728 },
  ],
  missing: { kind: "none" },
  send: "enabled",
};

const loaded = (form: Partial<CircularForm>): CircularsState => ({
  content: { kind: "loaded", form: { ...empty, ...form } },
  leave: { kind: "none" },
});

/** The first match; stories render in both themes at once. */
function first(elements: readonly HTMLElement[]): HTMLElement {
  const [element] = elements;
  if (element === undefined) {
    throw new Error("Nothing matched.");
  }
  return element;
}

const meta = preview.meta({
  title: "Features/Circulars/Circulars",
  component: CircularsView,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded({}),
    onSubjectChange: fn(),
    onBodyChange: fn(),
    onStatusesChange: fn(),
    onFiles: fn(),
    onRemoveFile: fn(),
    onSend: fn(),
    onRetry: fn(),
    onConfirm: fn(),
    onCancel: fn(),
    onStay: fn(),
    onLeave: fn(),
  },
});

export const Empty = meta.story({
  play: async ({ canvas }) => {
    await expect(
      first(canvas.getAllByRole("button", { name: "Rundbrief senden" })),
    ).toHaveAttribute("aria-disabled", "true");
    await expect(
      first(
        canvas.getAllByText("Es fehlt noch: Empfänger, Betreff, Nachricht."),
      ),
    ).toBeVisible();
  },
});

export const Filled = meta.story({
  args: { state: loaded(filled) },
  play: async ({ args, canvas }) => {
    await expect(first(canvas.getAllByText("69 Personen"))).toBeVisible();
    await expect(first(canvas.getAllByText("240 KB"))).toBeVisible();
    await userEvent.click(
      first(canvas.getAllByRole("button", { name: "Programm.pdf entfernen" })),
    );
    await expect(args.onRemoveFile).toHaveBeenCalledWith("1");
    await userEvent.click(
      first(canvas.getAllByRole("button", { name: "Rundbrief senden" })),
    );
    await expect(args.onSend).toHaveBeenCalledTimes(1);
  },
});

export const AttachmentRefused = meta.story({
  args: {
    state: loaded({
      ...filled,
      attachmentNotice: { kind: "refused", name: "setup.exe" },
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      first(canvas.getAllByText("setup.exe kann nicht angehängt werden.")),
    ).toBeVisible();
  },
});

export const MailNotConfigured = meta.story({
  args: {
    state: loaded({ mail: "unconfigured", editing: "disabled" }),
  },
  play: async ({ canvas }) => {
    await expect(
      first(
        canvas.getAllByText(/Der E-Mail-Versand ist noch nicht eingerichtet/),
      ),
    ).toBeVisible();
    await expect(
      first(canvas.getAllByRole("button", { name: "Rundbrief senden" })),
    ).toHaveAttribute("aria-disabled", "true");
  },
});

export const Confirming = meta.story({
  args: {
    state: loaded({
      ...filled,
      confirmation: {
        kind: "statuses",
        count: 69,
        statusNames: ["Bursch aktiv", "Alter Herr"],
        state: "enabled",
      },
    }),
  },
  play: async ({ args, canvasElement }) => {
    const dialog = first(
      await within(canvasElement.ownerDocument.body).findAllByRole(
        "alertdialog",
      ),
    );
    await expect(
      within(dialog).getByText("An 69 Personen (Bursch aktiv, Alter Herr)."),
    ).toBeVisible();
    await userEvent.click(
      within(dialog).getByRole("button", {
        name: "An 69 Personen senden",
      }),
    );
    await expect(args.onConfirm).toHaveBeenCalledTimes(1);
  },
});

export const Sent = meta.story({
  args: {
    state: loaded({
      result: {
        kind: "sent",
        reachedCount: 67,
        skipped: ["Karl Beispiel", "Otto Muster"],
      },
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      first(
        canvas.getAllByText(
          "Rundbrief an 67 Personen gesendet. 2 Personen haben keine E-Mail-Adresse und wurden übersprungen: Karl Beispiel, Otto Muster.",
        ),
      ),
    ).toBeVisible();
  },
});

export const PartlySent = meta.story({
  args: {
    state: loaded({
      ...filled,
      result: {
        kind: "partial",
        reachedCount: 50,
        notReached: ["Anton Alt", "Berta Bunt", "Carl Clever"],
        failure: { step: "recipient", smtpCode: 452 },
        retry: "enabled",
      },
    }),
  },
  play: async ({ args, canvas }) => {
    await expect(
      first(
        canvas.getAllByText(
          "An 50 von 53 Personen gesendet. 3 Personen haben den Rundbrief nicht erhalten: Der Mailserver hat abgelehnt (SMTP 452).",
        ),
      ),
    ).toBeVisible();
    await userEvent.click(
      first(canvas.getAllByRole("button", { name: "An die übrigen 3 senden" })),
    );
    await expect(args.onRetry).toHaveBeenCalledTimes(1);
  },
});

export const OutcomeUnknown = meta.story({
  args: {
    state: loaded({ ...filled, result: { kind: "outcomeUnknown" } }),
  },
  play: async ({ canvas }) => {
    await expect(
      first(
        canvas.getAllByText(
          /Der Rundbrief kann trotzdem schon gesendet worden sein/,
        ),
      ),
    ).toBeVisible();
    await expect(first(canvas.getAllByText("Programm.pdf"))).toBeVisible();
  },
});

export const Leaving = meta.story({
  args: {
    state: { ...loaded(filled), leave: { kind: "asking", reason: "draft" } },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = first(
      await within(canvasElement.ownerDocument.body).findAllByRole(
        "alertdialog",
      ),
    );
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Bleiben" }),
    );
    await expect(args.onStay).toHaveBeenCalledTimes(1);
  },
});
