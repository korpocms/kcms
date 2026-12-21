import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type AdministratorState,
  AdministratorView,
} from "./administrator-view";

const filled: AdministratorState = {
  values: {
    email: "anna@example.org",
    displayName: "Anna Schmidt",
    password: "ein langes Passwort",
    passwordConfirmation: "ein langes Passwort",
  },
  problems: {
    email: "none",
    displayName: "none",
    password: "none",
    passwordConfirmation: "none",
  },
  status: { kind: "idle" },
};

const meta = preview.meta({
  title: "Features/Installation/Administrator",
  component: AdministratorView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: {
      ...filled,
      values: {
        email: "",
        displayName: "",
        password: "",
        passwordConfirmation: "",
      },
      status: { kind: "migrated" },
    },
    onFieldChange: fn(),
    onSubmit: fn(),
  },
});

export const Migrated = meta.story({
  play: async ({ args, canvas }) => {
    for (const status of canvas.getAllByRole("status")) {
      await expect(status).toHaveTextContent("Die Datenbank ist eingerichtet.");
    }
    const [password] = canvas.getAllByLabelText(/^Passwort/);
    await expect(password).toHaveAttribute("autocomplete", "new-password");
    await expect(password).toHaveAccessibleDescription("12 bis 128 Zeichen.");
    await userEvent.type(password, "a");
    await expect(args.onFieldChange).toHaveBeenCalledWith("password", "a");
    await userEvent.type(password, "{Enter}");
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    password.blur();
  },
});

export const MissingFields = meta.story({
  args: {
    state: {
      ...filled,
      values: {
        email: "",
        displayName: "",
        password: "",
        passwordConfirmation: "",
      },
      problems: {
        email: "missing",
        displayName: "missing",
        password: "too-short",
        passwordConfirmation: "none",
      },
    },
  },
});

export const InvalidFields = meta.story({
  args: {
    state: {
      ...filled,
      values: {
        email: "anna",
        displayName: "A".repeat(101),
        password: "x".repeat(129),
        passwordConfirmation: "y",
      },
      problems: {
        email: "invalid",
        displayName: "too-long",
        password: "too-long",
        passwordConfirmation: "mismatch",
      },
    },
  },
  play: async ({ canvas }) => {
    for (const confirmation of canvas.getAllByLabelText(
      /Passwort wiederholen/,
    )) {
      await expect(confirmation).toHaveAttribute("aria-invalid", "true");
    }
  },
});

export const Submitting = meta.story({
  args: { state: { ...filled, status: { kind: "submitting" } } },
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole("button", {
      name: "Administrator anlegen",
    })) {
      await expect(button).toHaveAttribute("aria-disabled", "true");
    }
  },
});

export const Rejected = meta.story({
  args: { state: { ...filled, status: { kind: "rejected" } } },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent("nicht angelegt");
    }
  },
});

export const Failed = meta.story({
  args: { state: { ...filled, status: { kind: "failed" } } },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent("gerade nicht angelegt");
    }
  },
});
