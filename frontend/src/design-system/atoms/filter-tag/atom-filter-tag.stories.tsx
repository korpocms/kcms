import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent } from "storybook/test";
import { AtomText } from "../text/atom-text.tsx";
import { AtomFilterTag } from "./atom-filter-tag.tsx";

const meta = {
  title: "Atoms/FilterTag",
  component: AtomFilterTag,
  args: {
    name: "Semester",
    value: "WS 2026/27",
    editLabel: "Semester ändern",
    removeLabel: "Filter Semester entfernen",
    isOpen: false,
    onOpenChange: fn(),
    onRemove: fn(),
    children: <AtomText text="Editor" font="body" />,
  },
} satisfies Meta<typeof AtomFilterTag>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A press on the tag asks to open its editor; × removes it. */
export const Default: Story = {
  play: async ({ args, canvas }) => {
    const [edit] = canvas.getAllByRole("button", {
      name: "Semester: WS 2026/27, Semester ändern",
    });
    await userEvent.click(edit as HTMLElement);
    await expect(args.onOpenChange).toHaveBeenCalledWith(true);
    const [remove] = canvas.getAllByRole("button", {
      name: "Filter Semester entfernen",
    });
    await userEvent.click(remove as HTMLElement);
    await expect(args.onRemove).toHaveBeenCalled();
  },
};

/** A long value ends in an ellipsis. */
export const LongValue: Story = {
  args: {
    name: "Hochgeladen von",
    value: "Maximilian von Hohenzollern-Sigmaringen",
  },
};

/** Open: the editor shows in a panel below the tag. */
export const Open: Story = {
  render: function Render(args) {
    const [isOpen, setOpen] = useState(true);
    return <AtomFilterTag {...args} isOpen={isOpen} onOpenChange={setOpen} />;
  },
  play: async () => {
    await expect(
      await screen.findByRole("dialog", { name: "Semester ändern" }),
    ).toBeVisible();
    await userEvent.keyboard("{Escape}");
  },
};

/**
 * Edited in place: the cursor stands in the values, the panel stays open,
 * and typing reports the text; Enter closes the tag.
 */
export const EditedInPlace: Story = {
  args: { name: "Status", value: "Fux, Bursch", editLabel: "Status ändern" },
  render: function Render(args) {
    const [isOpen, setOpen] = useState(true);
    const [text, setText] = useState("Fux,Bursch");
    return (
      <AtomFilterTag
        {...args}
        value={text}
        isOpen={isOpen}
        onOpenChange={setOpen}
        text={{ value: text, onChange: setText }}
      />
    );
  },
  play: async ({ canvas }) => {
    const [input] = canvas.getAllByRole("textbox", {
      name: "Status, Status ändern",
    });
    if (input === undefined) {
      throw new Error("The tag shows no text field.");
    }
    await expect(input).toHaveFocus();
    await expect((await screen.findAllByText("Editor"))[0]).toBeVisible();
    await userEvent.type(input, ",*herr");
    await expect(input).toHaveValue("Fux,Bursch,*herr");
    await userEvent.keyboard("{Enter}");
    const [tag] = canvas.getAllByRole("button", {
      name: "Status: Fux,Bursch,*herr, Status ändern",
    });
    await expect(tag).toBeVisible();
  },
};

/**
 * A part that does not apply: red, dashed, and crossed out; a press asks
 * to open what fixes it.
 */
export const Unapplied: Story = {
  args: {
    name: "status:Fuxx",
    value: "",
    isUnapplied: true,
    editLabel: "status:Fuxx korrigieren",
    removeLabel: "status:Fuxx entfernen, wird nicht angewendet",
  },
  play: async ({ args, canvas }) => {
    const [edit] = canvas.getAllByRole("button", {
      name: "status:Fuxx, status:Fuxx korrigieren",
    });
    await userEvent.click(edit as HTMLElement);
    await expect(args.onOpenChange).toHaveBeenCalledWith(true);
  },
};
