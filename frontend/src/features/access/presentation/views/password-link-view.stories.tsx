import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type PasswordLinkState, PasswordLinkView } from "./password-link-view";

const activation: PasswordLinkState = {
  kind: "valid",
  linkKind: "activation",
  displayName: "Ben Berg",
  email: "ben@verein.example",
  password: "",
  reveal: "hidden",
  rule: { kind: "missing", characters: 12 },
  status: { kind: "idle" },
};

const meta = preview.meta({
  title: "Features/Access/PasswordLink",
  component: PasswordLinkView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: activation,
    forgotHref: "/app/password/forgot",
    onPasswordChange: fn(),
    onRevealChange: fn(),
    onSubmit: fn(),
  },
});

export const Activation = meta.story({
  play: async ({ args, canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      level: 1,
      name: "Willkommen – lege dein Passwort fest",
    })) {
      await expect(heading).toBeVisible();
    }
    await expect(
      canvas.getAllByText(
        "Passwort festlegen für Ben Berg (ben@verein.example).",
      ),
    ).toHaveLength(2);
    const [password] = canvas.getAllByLabelText(/Neues Passwort/);
    await expect(password).toHaveAttribute("type", "password");
    await expect(password).toHaveAttribute("autocomplete", "new-password");
    await expect(password).toHaveAccessibleDescription(
      "Mindestens 12 Zeichen – noch 12 Zeichen.",
    );
    await userEvent.type(password, "a");
    await expect(args.onPasswordChange).toHaveBeenCalledWith("a");
    const [reveal] = canvas.getAllByRole("checkbox", {
      name: "Passwort anzeigen",
    });
    await userEvent.click(reveal);
    await expect(args.onRevealChange).toHaveBeenCalledWith(true);
    const [submit] = canvas.getAllByRole("button", {
      name: "Passwort festlegen",
    });
    await userEvent.click(submit);
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
  },
});

export const ResetShown = meta.story({
  args: {
    state: {
      ...activation,
      linkKind: "reset",
      password: "ein langes Passwort",
      reveal: "shown",
      rule: { kind: "met" },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Neues Passwort festlegen" }),
    ).toHaveLength(2);
    const [password] = canvas.getAllByLabelText(/Neues Passwort/);
    await expect(password).toHaveAttribute("type", "text");
    await expect(password).toHaveAccessibleDescription(
      "Mindestens 12 Zeichen – erfüllt.",
    );
  },
});

export const AlmostLongEnough = meta.story({
  args: {
    state: {
      ...activation,
      password: "elf Zeichen",
      rule: { kind: "missing", characters: 1 },
    },
  },
});

export const TooShort = meta.story({
  args: {
    state: {
      ...activation,
      password: "zu kurz",
      rule: { kind: "missing", characters: 5 },
      status: { kind: "too-short" },
    },
  },
  play: async ({ canvas }) => {
    const [password] = canvas.getAllByLabelText(/Neues Passwort/);
    await expect(password).toHaveAttribute("aria-invalid", "true");
  },
});

export const TooLong = meta.story({
  args: {
    state: {
      ...activation,
      password: "x".repeat(129),
      rule: { kind: "too-long" },
      status: { kind: "too-long" },
    },
  },
});

export const Submitting = meta.story({
  args: {
    state: {
      ...activation,
      password: "ein langes Passwort",
      rule: { kind: "met" },
      status: { kind: "submitting" },
    },
  },
});

export const Rejected = meta.story({
  args: {
    state: {
      ...activation,
      password: "ein langes Passwort",
      rule: { kind: "met" },
      status: { kind: "rejected" },
    },
  },
});

export const SaveFailed = meta.story({
  args: {
    state: {
      ...activation,
      password: "ein langes Passwort",
      rule: { kind: "met" },
      status: { kind: "failed" },
    },
  },
});

export const Invalid = meta.story({
  args: { state: { kind: "invalid" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Dieser Link ist abgelaufen oder wurde schon verwendet.",
      ),
    ).toHaveLength(2);
    const [forgot] = canvas.getAllByRole("link", {
      name: "Neuen Link anfordern",
    });
    await expect(forgot).toHaveAttribute("href", "/app/password/forgot");
  },
});

export const Checking = meta.story({
  args: { state: { kind: "checking" } },
});

export const LoadFailed = meta.story({
  args: { state: { kind: "load-failed" } },
});
