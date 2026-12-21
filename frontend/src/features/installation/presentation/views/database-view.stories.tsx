import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type DatabaseState, DatabaseView } from "./database-view";

const suggested: DatabaseState = {
  values: {
    host: "database",
    port: "3306",
    name: "kcms",
    user: "kcms",
    password: "",
  },
  problems: { host: "none", port: "none", name: "none", user: "none" },
  status: { kind: "idle" },
};

const meta = preview.meta({
  title: "Features/Installation/Database",
  component: DatabaseView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: suggested,
    onFieldChange: fn(),
    onSubmit: fn(),
  },
});

export const Suggested = meta.story({
  play: async ({ args, canvas }) => {
    const [host] = canvas.getAllByLabelText(/Server/);
    await expect(host).toHaveValue("database");
    const [password] = canvas.getAllByLabelText(/Passwort/);
    await expect(password).toHaveAttribute("type", "password");
    await expect(password).toHaveValue("");
    await userEvent.type(password, "x");
    await expect(args.onFieldChange).toHaveBeenCalledWith("password", "x");
    await userEvent.type(password, "{Enter}");
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    password.blur();
  },
});

export const Empty = meta.story({
  args: {
    state: {
      ...suggested,
      values: { host: "", port: "3306", name: "", user: "", password: "" },
    },
  },
});

export const InvalidFields = meta.story({
  args: {
    state: {
      ...suggested,
      values: { host: "", port: "70000", name: "", user: "", password: "" },
      problems: {
        host: "missing",
        port: "invalid",
        name: "missing",
        user: "missing",
      },
    },
  },
  play: async ({ canvas }) => {
    for (const port of canvas.getAllByLabelText(/Port/)) {
      await expect(port).toHaveAttribute("aria-invalid", "true");
      await expect(port).toHaveAccessibleDescription(
        expect.stringContaining("Bitte gib eine Zahl von 1 bis 65535 ein."),
      );
    }
  },
});

export const Submitting = meta.story({
  args: { state: { ...suggested, status: { kind: "submitting" } } },
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole("button", {
      name: "Verbindung prüfen",
    })) {
      await expect(button).toHaveAttribute("aria-disabled", "true");
    }
  },
});

export const ConnectionFailed = meta.story({
  args: { state: { ...suggested, status: { kind: "connection-failed" } } },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent("keine Verbindung");
    }
  },
});

export const PrivilegeMissing = meta.story({
  args: { state: { ...suggested, status: { kind: "privilege-missing" } } },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent("keine Tabellen anlegen");
    }
  },
});

export const Failed = meta.story({
  args: { state: { ...suggested, status: { kind: "failed" } } },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent("nicht geprüft werden");
    }
  },
});
