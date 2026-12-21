import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type SetupCodeState, SetupCodeView } from "./setup-code-view";

const filled: SetupCodeState = {
  code: "ABCD-EFGH-JKMN",
  codeProblem: "none",
  status: { kind: "idle" },
};

const meta = preview.meta({
  title: "Features/Installation/Setup code",
  component: SetupCodeView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: { ...filled, code: "" },
    onCodeChange: fn(),
    onSubmit: fn(),
  },
});

export const Idle = meta.story({
  play: async ({ args, canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      level: 1,
      name: "KCMS einrichten",
    })) {
      await expect(heading).toBeVisible();
    }
    for (const description of canvas.getAllByText(/kcms-setup-code\.php/)) {
      await expect(description).toHaveTextContent("FTP");
    }
    const [code] = canvas.getAllByLabelText(/Einrichtungscode/);
    await userEvent.type(code, "a");
    await expect(args.onCodeChange).toHaveBeenCalledWith("a");
    await userEvent.type(code, "{Enter}");
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    code.blur();
  },
});

export const Missing = meta.story({
  args: { state: { ...filled, code: "", codeProblem: "missing" } },
  play: async ({ canvas }) => {
    for (const code of canvas.getAllByLabelText(/Einrichtungscode/)) {
      await expect(code).toHaveAttribute("aria-invalid", "true");
    }
  },
});

export const Submitting = meta.story({
  args: { state: { ...filled, status: { kind: "submitting" } } },
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole("button", { name: "Weiter" })) {
      await expect(button).toHaveAttribute("aria-disabled", "true");
    }
  },
});

export const WrongCode = meta.story({
  args: { state: { ...filled, status: { kind: "wrong-code" } } },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent("Der Code stimmt nicht.");
    }
  },
});

export const Throttled = meta.story({
  args: {
    state: {
      ...filled,
      status: { kind: "throttled", retryAfterSeconds: 120 },
    },
  },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent("in 2 Minuten");
    }
  },
});

export const ClaimLost = meta.story({
  args: { state: { ...filled, code: "", status: { kind: "claim-lost" } } },
  play: async ({ canvas }) => {
    for (const status of canvas.getAllByRole("status")) {
      await expect(status).toHaveTextContent("nicht mehr gültig");
    }
  },
});

export const Failed = meta.story({
  args: { state: { ...filled, status: { kind: "failed" } } },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent("nicht geprüft werden");
    }
  },
});
