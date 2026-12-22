import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type RegistrationState, RegistrationView } from "./registration-view";

const empty: RegistrationState = {
  values: { email: "", firstName: "", lastName: "", birthday: "" },
  honeypot: "",
  errors: {},
  status: "idle",
};

const filled: RegistrationState = {
  ...empty,
  values: {
    email: "ben@verein.example",
    firstName: "Ben",
    lastName: "Berg",
    birthday: "2004-05-06",
  },
};

const meta = preview.meta({
  title: "Features/Registration/Form",
  component: RegistrationView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: empty,
    loginHref: "/app/login",
    onChange: fn(),
    onHoneypotChange: fn(),
    onSubmit: fn(),
  },
});

export const Idle = meta.story({
  play: async ({ args, canvas }) => {
    const [firstName] = canvas.getAllByLabelText(/Vorname/);
    await userEvent.type(firstName, "B");
    await expect(args.onChange).toHaveBeenCalledWith("firstName", "B");
    const [birthday] = canvas.getAllByLabelText(/Geburtstag/);
    await expect(birthday).toHaveAttribute("type", "date");
    const [submit] = canvas.getAllByRole("button", {
      name: "Registrierung senden",
    });
    await userEvent.click(submit);
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    const [login] = canvas.getAllByRole("link", {
      name: "Zurück zur Anmeldung",
    });
    await expect(login).toHaveAttribute("href", "/app/login");
  },
});

export const MissingFields = meta.story({
  args: {
    state: {
      ...empty,
      errors: {
        email: "missing",
        firstName: "missing",
        lastName: "missing",
        birthday: "missing",
      },
    },
  },
  play: async ({ canvas }) => {
    for (const email of canvas.getAllByLabelText(/E-Mail-Adresse/)) {
      await expect(email).toHaveAttribute("aria-invalid", "true");
    }
  },
});

export const Submitting = meta.story({
  args: { state: { ...filled, status: "submitting" } },
});

export const Invalid = meta.story({
  args: { state: { ...filled, status: "invalid" } },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent("Bitte prüfe deine Angaben");
    }
  },
});

export const Failed = meta.story({
  args: { state: { ...filled, status: "failed" } },
});

export const Sent = meta.story({
  args: { state: { ...filled, status: "sent" } },
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByText("Registrierung gesendet")) {
      await expect(heading).toBeVisible();
    }
  },
});

export const InvalidEmail = meta.story({
  args: {
    state: {
      ...filled,
      values: { ...filled.values, email: "ben@verein" },
      errors: { email: "invalidEmail" },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Bitte gib eine gültige E-Mail-Adresse ein.")[0],
    ).toBeVisible();
  },
});
