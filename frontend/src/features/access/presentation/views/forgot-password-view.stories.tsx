import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type ForgotPasswordState,
  ForgotPasswordView,
} from "./forgot-password-view";

const filled: ForgotPasswordState = {
  kind: "form",
  email: "anna@example.org",
  emailProblem: "none",
  status: { kind: "idle" },
};

const meta = preview.meta({
  title: "Features/Access/ForgotPassword",
  component: ForgotPasswordView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: { ...filled, email: "" },
    loginHref: "/app/login",
    onEmailChange: fn(),
    onSubmit: fn(),
  },
});

export const Idle = meta.story({
  play: async ({ args, canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      level: 1,
      name: "Passwort vergessen",
    })) {
      await expect(heading).toBeVisible();
    }
    const [email] = canvas.getAllByLabelText(/E-Mail-Adresse/);
    await expect(email).toHaveAttribute("type", "email");
    await expect(email).toHaveAttribute("autocomplete", "username");
    await userEvent.type(email, "a");
    await expect(args.onEmailChange).toHaveBeenCalledWith("a");
    await userEvent.type(email, "{Enter}");
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    email.blur();
    const [login] = canvas.getAllByRole("link", {
      name: "Zurück zur Anmeldung",
    });
    await expect(login).toHaveAttribute("href", "/app/login");
  },
});

export const MissingEmail = meta.story({
  args: { state: { ...filled, email: "", emailProblem: "missing" } },
  play: async ({ canvas }) => {
    for (const email of canvas.getAllByLabelText(/E-Mail-Adresse/)) {
      await expect(email).toHaveAttribute("aria-invalid", "true");
      await expect(email).toHaveAccessibleDescription(
        "Bitte gib deine E-Mail-Adresse ein.",
      );
    }
  },
});

export const Submitting = meta.story({
  args: { state: { ...filled, status: { kind: "submitting" } } },
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole("button", {
      name: "Link anfordern",
    })) {
      await expect(button).toHaveAttribute("aria-disabled", "true");
    }
  },
});

export const Requested = meta.story({
  args: { state: { kind: "requested" } },
  play: async ({ canvas }) => {
    for (const message of canvas.getAllByText(
      /Wenn ein Konto mit dieser Adresse existiert, haben wir dir einen Link geschickt\. Er ist eine Stunde gültig\./,
    )) {
      await expect(message).toBeVisible();
    }
    await expect(canvas.queryAllByLabelText(/E-Mail-Adresse/)).toHaveLength(0);
    const [login] = canvas.getAllByRole("link", {
      name: "Zurück zur Anmeldung",
    });
    await expect(login).toHaveAttribute("href", "/app/login");
  },
});

export const Unavailable = meta.story({
  args: { state: { ...filled, status: { kind: "unavailable" } } },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent(
        "Passwort-Zurücksetzen per E-Mail ist nicht eingerichtet. Wende dich an einen Administrator.",
      );
    }
  },
});

export const ThrottledSeconds = meta.story({
  args: {
    state: {
      ...filled,
      status: { kind: "throttled", retryAfterSeconds: 32 },
    },
  },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent("in 32 Sekunden");
    }
  },
});

export const ThrottledMinutes = meta.story({
  args: {
    state: {
      ...filled,
      status: { kind: "throttled", retryAfterSeconds: 512 },
    },
  },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent("in 9 Minuten");
    }
  },
});

export const Failed = meta.story({
  args: { state: { ...filled, status: { kind: "failed" } } },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent("Das hat gerade nicht geklappt.");
    }
  },
});
