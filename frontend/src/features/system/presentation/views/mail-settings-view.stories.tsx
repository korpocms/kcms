import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type MailForm,
  MailSettingsView,
  type MailSettingsState,
} from "./mail-settings-view";

const configured: MailForm = {
  server: "configured",
  host: "smtp.verein.example",
  port: "587",
  encryption: "starttls",
  username: "kcms@verein.example",
  password: { kind: "stored", value: "" },
  senderAddress: "kcms@verein.example",
  batchSize: "50",
  headers: [
    {
      key: "0",
      name: "BIMI-Selector",
      value: "v=BIMI1; s=kcms",
      issue: "none",
    },
  ],
  errors: {
    host: "none",
    port: "none",
    username: "none",
    password: "none",
    senderAddress: "none",
    batchSize: "none",
    headers: "none",
  },
  addHeader: "enabled",
  notice: "none",
  saveState: "enabled",
  test: { kind: "ready", button: "enabled" },
  testResult: { kind: "none" },
};

const loaded = (form: Partial<MailForm>): MailSettingsState => ({
  content: { kind: "loaded", form: { ...configured, ...form } },
  toast: { kind: "none" },
});

const meta = preview.meta({
  title: "Features/System/MailSettings",
  component: MailSettingsView,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded({}),
    onChange: fn(),
    onEncryptionChange: fn(),
    onPasswordChange: fn(),
    onRemovePassword: fn(),
    onKeepPassword: fn(),
    onHeaderChange: fn(),
    onAddHeader: fn(),
    onRemoveHeader: fn(),
    onSave: fn(),
    onSendTest: fn(),
  },
});

export const Configured = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByText(
        "Ein Passwort ist gespeichert. Leer lassen, um es zu behalten.",
      )[0],
    ).toBeVisible();
    const [test] = canvas.getAllByRole("button", { name: "Testmail senden" });
    await userEvent.click(test as HTMLElement);
    await expect(args.onSendTest).toHaveBeenCalledTimes(1);
    const [remove] = canvas.getAllByRole("button", {
      name: "Kopfzeile 1 entfernen",
    });
    await userEvent.click(remove as HTMLElement);
    await expect(args.onRemoveHeader).toHaveBeenCalledWith(0);
  },
});

export const Unconfigured = meta.story({
  args: {
    state: loaded({
      server: "unconfigured",
      host: "",
      username: "",
      password: { kind: "none-stored", value: "" },
      senderAddress: "",
      headers: [],
      test: { kind: "needs-server" },
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(/Es ist noch kein Mailserver eingerichtet/)[0],
    ).toBeVisible();
    for (const button of canvas.getAllByRole("button", {
      name: "Testmail senden",
    })) {
      await expect(button).toBeDisabled();
    }
  },
});

export const RemovingPassword = meta.story({
  args: { state: loaded({ password: { kind: "removing" } }) },
  play: async ({ args, canvas }) => {
    const [keep] = canvas.getAllByRole("button", { name: "Passwort behalten" });
    await userEvent.click(keep as HTMLElement);
    await expect(args.onKeepPassword).toHaveBeenCalledTimes(1);
  },
});

export const RefusedValues = meta.story({
  args: {
    state: loaded({
      port: "70000",
      headers: [
        {
          key: "0",
          name: "Reply-To",
          value: "x@example.org",
          issue: "reserved",
        },
        { key: "1", name: "X-Kcms", value: "", issue: "value" },
        { key: "2", name: "x-kcms", value: "1", issue: "duplicate" },
      ],
      errors: { ...configured.errors, port: "invalid" },
      notice: "rejected",
      test: { kind: "needs-save" },
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Diese Kopfzeile setzt KCMS selbst, etwa From oder Subject.",
      )[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByText("Speichere zuerst deine Änderungen.")[0],
    ).toBeVisible();
  },
});

export const TestSent = meta.story({
  args: {
    state: loaded({
      testResult: { kind: "sent", recipient: "anna@verein.example" },
    }),
  },
});

export const TestFailed = meta.story({
  args: {
    state: loaded({
      testResult: {
        kind: "failed",
        reason: "The mail server refused the login (SMTP 535).",
      },
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        /The mail server refused the login \(SMTP 535\)\./,
      )[0],
    ).toBeVisible();
  },
});

export const TestUnavailable = meta.story({
  args: { state: loaded({ testResult: { kind: "unavailable" } }) },
});

export const TestError = meta.story({
  args: { state: loaded({ testResult: { kind: "error" } }) },
});

export const Sending = meta.story({
  args: {
    state: loaded({
      saveState: "pending",
      test: { kind: "ready", button: "pending" },
    }),
  },
});

export const SaveFailed = meta.story({
  args: {
    state: loaded({
      notice: "save-failed",
      addHeader: "disabled",
      errors: { ...configured.errors, headers: "too-many" },
    }),
  },
});

export const Saved = meta.story({
  args: {
    state: { ...loaded({}), toast: { kind: "saved", key: 1 } },
  },
});

export const Loading = meta.story({
  args: { state: { content: { kind: "loading" }, toast: { kind: "none" } } },
});

export const LoadFailed = meta.story({
  args: { state: { content: { kind: "failed" }, toast: { kind: "none" } } },
});
