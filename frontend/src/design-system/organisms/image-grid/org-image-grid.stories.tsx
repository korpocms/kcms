import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { type ImageGridImage, OrgImageGrid } from "./org-image-grid.tsx";

/** Pictures drawn for the stories, each a landscape in its own colours. */
function picture(sky: string, land: string): string {
  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'%3E%3Crect width='300' height='200' fill='%23${sky}'/%3E%3Cpath d='M0 150 Q75 100 150 150 T300 140 V200 H0Z' fill='%23${land}'/%3E%3C/svg%3E`;
}

const COLOURS = [
  ["87a9c9", "5d8a5b"],
  ["c98787", "8a6a5b"],
  ["b7a0d6", "4f6f8f"],
  ["d6c3a0", "7a8f4f"],
] as const;

function image(
  index: number,
  isPublic: boolean,
  isOwn = false,
): ImageGridImage {
  const [sky, land] = COLOURS[index % COLOURS.length] ?? COLOURS[0];
  const name = `IMG_${2041 + index}.jpg`;
  return {
    id: `p-${index}`,
    src: picture(sky, land),
    openLabel: `${name} groß ansehen`,
    badges: [
      isPublic
        ? { label: "öffentlich", glyph: glyphs.globe, tone: "primary" }
        : { label: "intern", glyph: glyphs.lock, tone: "neutral" },
      ...(isOwn
        ? [{ label: "von mir", glyph: glyphs.user, tone: "neutral" } as const]
        : []),
    ],
    selectLabel: `${name} auswählen`,
  };
}

const onOpen = fn();

const meta = {
  title: "Organisms/ImageGrid",
  component: OrgImageGrid,
  args: {
    label: "Fotos",
    emptyText: "Noch keine Fotos.",
    onOpen,
    groups: [
      {
        id: "internal",
        title: "Intern",
        images: [0, 1, 2, 3, 4].map((index) => image(index, false, index < 2)),
      },
      {
        id: "public",
        title: "Öffentlich",
        images: [5, 6].map((index) => image(index, true, index === 5)),
      },
    ],
  },
} satisfies Meta<typeof OrgImageGrid>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Grouped: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Intern (5)" }),
    ).toHaveLength(2);
    const [opens] = canvas.getAllByRole("button", {
      name: "IMG_2043.jpg groß ansehen",
    });
    await userEvent.click(opens);
    await expect(onOpen).toHaveBeenCalledWith("p-2");
  },
};

export const Ungrouped: Story = {
  args: {
    groups: [
      {
        id: "all",
        images: [0, 1, 2, 3, 4, 5].map((index) => image(index, index > 3)),
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("heading")).toEqual([]);
  },
};

/** Checkboxes on the pictures; the selected ones are framed. */
export const Selecting: Story = {
  render: function Render(args) {
    const [selected, setSelected] = useState<readonly string[]>(["p-1"]);
    return (
      <OrgImageGrid
        {...args}
        selection={{ selectedIds: selected, onChange: setSelected }}
      />
    );
  },
  play: async ({ canvas }) => {
    const [first] = canvas.getAllByRole("checkbox", {
      name: "IMG_2041.jpg auswählen",
    });
    await userEvent.click(first);
    await expect(first).toBeChecked();
    for (const checkbox of canvas.getAllByRole("checkbox", {
      name: "IMG_2042.jpg auswählen",
    })) {
      await expect(checkbox).toBeChecked();
    }
  },
};

export const Empty: Story = {
  args: { groups: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Noch keine Fotos.")).toHaveLength(2);
  },
};

export const Loading: Story = {
  args: { loadingLabel: "Fotos werden geladen" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Fotos werden geladen")).toHaveLength(2);
  },
};

/**
 * In selection mode, one stop of the Tab key: the arrow keys move between
 * the pictures and Space selects the one in focus.
 */
export const Keyboard: Story = {
  args: {
    keyboardHint: "Pfeiltasten wechseln das Foto, Leertaste wählt es aus.",
  },
  render: function Render(args) {
    const [selected, setSelected] = useState<readonly string[]>([]);
    return (
      <OrgImageGrid
        {...args}
        selection={{ selectedIds: selected, onChange: setSelected }}
      />
    );
  },
  play: async ({ canvas }) => {
    const [first] = canvas.getAllByRole("button", {
      name: "IMG_2041.jpg auswählen",
    });
    first.focus();
    await userEvent.keyboard("{ArrowRight}");
    const [second] = canvas.getAllByRole("button", {
      name: "IMG_2042.jpg auswählen",
    });
    await expect(second).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(second).toHaveAttribute("aria-pressed", "true");
    const [checkbox] = canvas.getAllByRole("checkbox", {
      name: "IMG_2042.jpg auswählen",
    });
    await expect(checkbox).toBeChecked();
    await expect(first).toHaveAttribute("tabindex", "-1");
  },
};

/** The photo open beside the grid, such as in a record panel, is ringed. */
export const Current: Story = {
  args: { currentId: "p-1" },
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelectorAll('[aria-current="true"]'),
    ).toHaveLength(2);
  },
};
