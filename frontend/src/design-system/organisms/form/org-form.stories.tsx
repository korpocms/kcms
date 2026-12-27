import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { MolNotice } from "../../molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../molecules/text-field/mol-text-field.tsx";
import { OrgForm, OrgFormRow } from "./org-form.tsx";

const meta = {
  title: "Organisms/Form",
  component: OrgForm,
  args: {
    title: "Kontaktdaten",
    fields: (
      <>
        <MolTextField label="Name" value="Anna Schmidt" onChange={fn()} />
        <MolTextField
          label="E-Mail-Adresse"
          type="email"
          value="anna@example.org"
          onChange={fn()}
        />
      </>
    ),
    submitLabel: "Speichern",
    onSubmit: fn(),
  },
} satisfies Meta<typeof OrgForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Speichern" });
    await userEvent.click(button);
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
  },
};

export const SubmitWithEnter: Story = {
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByLabelText("Name");
    await userEvent.type(field, "{Enter}");
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    field.blur();
  },
};

export const WithDescription: Story = {
  args: {
    description: "An diese Adresse gehen alle Einladungen des Vereins.",
  },
};

export const WithNotice: Story = {
  args: {
    notice: (
      <MolNotice
        tone="danger"
        text="Das hat nicht geklappt. Bitte versuche es später erneut."
      />
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("alert")).toHaveLength(2);
  },
};

export const SubmitEnabled: Story = {
  args: { submitState: "enabled" },
};

export const SubmitDisabled: Story = {
  args: { submitState: "disabled" },
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole("button", { name: "Speichern" })) {
      await expect(button).toBeDisabled();
    }
  },
};

export const SubmitPending: Story = {
  args: { submitState: "pending" },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Speichern" });
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button);
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

export const TitleElementHeading1: Story = {
  args: { titleElement: "h1" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 1, name: "Kontaktdaten" }),
    ).toHaveLength(2);
  },
};

export const TitleElementHeading2: Story = {
  args: { titleElement: "h2" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 2, name: "Kontaktdaten" }),
    ).toHaveLength(2);
  },
};

export const TitleElementHeading3: Story = {
  args: { titleElement: "h3" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 3, name: "Kontaktdaten" }),
    ).toHaveLength(2);
  },
};

export const TitleElementHeading4: Story = {
  args: { titleElement: "h4" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 4, name: "Kontaktdaten" }),
    ).toHaveLength(2);
  },
};

export const TitleElementParagraph: Story = {
  args: { titleElement: "p" },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("heading")).toHaveLength(0);
  },
};

export const TitleElementSpan: Story = {
  args: { titleElement: "span" },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("heading")).toHaveLength(0);
  },
};

export const WithFooter: Story = {
  args: {
    footer: <AtomLink label="Zur Anmeldung" href="/app/login" />,
  },
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", { name: "Zur Anmeldung" })) {
      await expect(link).toHaveAttribute("href", "/app/login");
    }
  },
};

export const WithSecondaryActions: Story = {
  args: {
    secondaryActions: (
      <AtomButton label="Abbrechen" appearance="secondary" onPress={fn()} />
    ),
  },
  play: async ({ args, canvas }) => {
    const [cancel] = canvas.getAllByRole("button", { name: "Abbrechen" });
    await userEvent.click(cancel);
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

export const WithFieldRow: Story = {
  args: {
    fields: (
      <>
        <OrgFormRow>
          <MolTextField label="Vorname" value="Anna" onChange={fn()} />
          <MolTextField label="Nachname" value="Schmidt" onChange={fn()} />
        </OrgFormRow>
        <MolTextField
          label="E-Mail-Adresse"
          type="email"
          value="anna@example.org"
          onChange={fn()}
        />
      </>
    ),
  },
};
