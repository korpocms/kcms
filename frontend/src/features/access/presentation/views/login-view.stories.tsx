import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type LoginState, LoginView } from "./login-view";

const filled: LoginState = {
  email: "anna@example.org",
  password: "ein langes Passwort",
  emailProblem: "none",
  passwordProblem: "none",
  status: { kind: "idle" },
};

const meta = preview.meta({
  title: "Features/Access/Login",
  component: LoginView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: {
      ...filled,
      email: "",
      password: "",
    },
    registerHref: "/app/register",
    forgotHref: "/app/password/forgot",
    onEmailChange: fn(),
    onPasswordChange: fn(),
    onSubmit: fn(),
  },
});

export const Idle = meta.story({
  play: async ({ args, canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      level: 1,
      name: "Anmelden",
    })) {
      await expect(heading).toBeVisible();
    }
    const [email] = canvas.getAllByLabelText(/E-Mail-Adresse/);
    await userEvent.type(email, "a");
    await expect(args.onEmailChange).toHaveBeenCalledWith("a");
    const [password] = canvas.getAllByLabelText(/Passwort/);
    await expect(password).toHaveAttribute("type", "password");
    await expect(password).toHaveAttribute("autocomplete", "current-password");
    await userEvent.type(password, "{Enter}");
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    password.blur();
    const [register] = canvas.getAllByRole("link", { name: "Registrieren" });
    await expect(register).toHaveAttribute("href", "/app/register");
    const [forgot] = canvas.getAllByRole("link", {
      name: "Passwort vergessen?",
    });
    await expect(forgot).toHaveAttribute("href", "/app/password/forgot");
  },
});

export const MissingFields = meta.story({
  args: {
    state: {
      ...filled,
      email: "",
      password: "",
      emailProblem: "missing",
      passwordProblem: "missing",
    },
  },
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
    for (const button of canvas.getAllByRole("button", { name: "Anmelden" })) {
      await expect(button).toHaveAttribute("aria-disabled", "true");
    }
  },
});

export const InvalidCredentials = meta.story({
  args: { state: { ...filled, status: { kind: "invalid-credentials" } } },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent(
        "E-Mail-Adresse oder Passwort stimmen nicht.",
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
      await expect(alert).toHaveTextContent(
        "Die Anmeldung hat gerade nicht geklappt.",
      );
    }
  },
});
