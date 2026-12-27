import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { OrgTaskList } from "./org-task-list.tsx";

const meta = {
  title: "Organisms/TaskList",
  component: OrgTaskList,
  parameters: { layout: "padded" },
  args: {
    label: "Zu erledigen",
    items: [
      {
        id: "requests",
        glyph: glyphs.userPlus,
        count: { value: 2, label: "Registrierungen freigeben: 2 offen" },
        label: "Registrierungen freigeben",
        action: { href: "#registrierungen" },
      },
      {
        id: "photos",
        glyph: glyphs.images,
        count: { value: 5, label: "Veranstaltungen ohne Fotos: 5" },
        label: "Veranstaltungen ohne Fotos",
        action: { onPress: fn() },
      },
      {
        id: "chargen",
        glyph: glyphs.briefcase,
        label: "Chargen eintragen",
        detail: "SS 2027",
        action: { href: "#semester" },
      },
      {
        id: "address",
        glyph: glyphs.mapPinHouse,
        label: "Bestätige deine Adresse",
        detail: "Heimatanschrift",
        action: { label: "Bestätigen", onPress: fn() },
      },
    ],
  },
} satisfies Meta<typeof OrgTaskList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const LinksAndButtons: Story = {
  play: async ({ args, canvas }) => {
    const [link] = canvas.getAllByRole("link", {
      name: "Registrierungen freigeben: 2 offen",
    });
    await expect(link).toHaveAttribute("href", "#registrierungen");
    const [button] = canvas.getAllByRole("button", {
      name: "Veranstaltungen ohne Fotos: 5",
    });
    if (button !== undefined) {
      await userEvent.click(button);
    }
    await expect(
      canvas.queryAllByRole("button", { name: "Bestätige deine Adresse" }),
    ).toEqual([]);
    const [confirm] = canvas.getAllByRole("button", { name: "Bestätigen" });
    if (confirm !== undefined) {
      await userEvent.click(confirm);
    }
    const address = args.items[3]?.action;
    if (address !== undefined && "onPress" in address) {
      await expect(address.onPress).toHaveBeenCalled();
    }
    const photos = args.items[1]?.action;
    if (photos !== undefined && "onPress" in photos) {
      await expect(photos.onPress).toHaveBeenCalled();
    }
  },
};
