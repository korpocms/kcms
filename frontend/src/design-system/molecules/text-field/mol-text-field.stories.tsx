import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolTextField } from "./mol-text-field.tsx";

const meta = {
  title: "Molecules/TextField",
  component: MolTextField,
  args: {
    label: "E-Mail-Adresse",
    value: "",
    onChange: fn(),
  },
} satisfies Meta<typeof MolTextField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ args, canvas }) => {
    const inputs = canvas.getAllByLabelText("E-Mail-Adresse");
    await expect(inputs).toHaveLength(2);
    const [input] = inputs;
    await userEvent.type(input, "a");
    await expect(args.onChange).toHaveBeenCalledWith("a");
    input.blur();
  },
};

export const Filled: Story = {
  args: { value: "anna@example.org" },
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByLabelText("E-Mail-Adresse")) {
      await expect(input).toHaveValue("anna@example.org");
    }
  },
};

export const WithHint: Story = {
  args: { hint: "An diese Adresse gehen alle Einladungen." },
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByLabelText("E-Mail-Adresse")) {
      await expect(input).toHaveAccessibleDescription(
        "An diese Adresse gehen alle Einladungen.",
      );
    }
  },
};

export const WithError: Story = {
  args: {
    value: "anna@",
    error: "Bitte gib eine gültige E-Mail-Adresse ein.",
  },
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByLabelText("E-Mail-Adresse")) {
      await expect(input).toHaveAttribute("aria-invalid", "true");
      await expect(input).toHaveAccessibleDescription(
        "Bitte gib eine gültige E-Mail-Adresse ein.",
      );
    }
  },
};

export const WithHintAndError: Story = {
  args: {
    value: "anna@",
    hint: "An diese Adresse gehen alle Einladungen.",
    error: "Bitte gib eine gültige E-Mail-Adresse ein.",
  },
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByLabelText("E-Mail-Adresse")) {
      await expect(input).toHaveAccessibleDescription(
        "An diese Adresse gehen alle Einladungen. Bitte gib eine gültige E-Mail-Adresse ein.",
      );
    }
  },
};

export const Required: Story = {
  args: { isRequired: true },
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByLabelText("E-Mail-Adresse")) {
      await expect(input).toBeRequired();
    }
  },
};

export const TypeText: Story = {
  args: { type: "text", label: "Name", value: "Anna Schmidt" },
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByLabelText("Name")) {
      await expect(input).toHaveAttribute("type", "text");
    }
  },
};

export const TypeEmail: Story = {
  args: { type: "email", value: "anna@example.org" },
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByLabelText("E-Mail-Adresse")) {
      await expect(input).toHaveAttribute("type", "email");
    }
  },
};

export const TypePassword: Story = {
  args: { type: "password", label: "Passwort", value: "geheim123" },
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByLabelText("Passwort")) {
      await expect(input).toHaveAttribute("type", "password");
    }
  },
};

export const AutoCompleteCurrentPassword: Story = {
  args: {
    type: "password",
    label: "Passwort",
    autoComplete: "current-password",
  },
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByLabelText("Passwort")) {
      await expect(input).toHaveAttribute("autocomplete", "current-password");
    }
  },
};

export const WithSuggestions: Story = {
  args: {
    label: "Dresscode",
    value: "Kleines Couleur",
    suggestions: ["Zivil", "Kleines Couleur", "Vollcouleur"],
  },
  play: async ({ canvas }) => {
    for (const input of canvas.getAllByRole("combobox", {
      name: "Dresscode",
    })) {
      await expect(input).toHaveValue("Kleines Couleur");
    }
  },
};

export const Multiline: Story = {
  args: {
    label: "Beschreibung",
    value: "Traditionelle Kneipe zum Jahresende.\nAnschließend Ausklang.",
    isMultiline: true,
  },
  play: async ({ args, canvas }) => {
    const [area] = canvas.getAllByRole("textbox", { name: "Beschreibung" });
    await expect(area.tagName).toBe("TEXTAREA");
    await userEvent.type(area, "!");
    await expect(args.onChange).toHaveBeenCalled();
    area.blur();
  },
};
