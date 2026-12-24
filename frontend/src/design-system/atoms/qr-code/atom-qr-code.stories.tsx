import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomQrCode } from "./atom-qr-code.tsx";

const meta = {
  title: "Atoms/QrCode",
  component: AtomQrCode,
  args: {
    text: "https://verbindung.example/app/",
    label: "QR-Code zum Öffnen der App",
  },
} satisfies Meta<typeof AtomQrCode>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Both themes draw dark modules on white, so every scanner reads it. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const codes = canvas.getAllByRole("img", {
      name: "QR-Code zum Öffnen der App",
    });
    await expect(codes).toHaveLength(2);
    for (const code of codes) {
      await expect(code).toHaveStyle({
        backgroundColor: "rgb(255, 255, 255)",
        fill: "rgb(15, 17, 20)",
      });
      // A text of 31 bytes takes 29 modules, and the quiet zone 4 on each
      // side; the first run of dark modules is the top of a finder pattern.
      await expect(code).toHaveAttribute("viewBox", "0 0 37 37");
      await expect(code.querySelector("path")?.getAttribute("d")).toMatch(
        /^M4 4h7v1h-7z/,
      );
    }
  },
};

export const LongText: Story = {
  args: {
    text: `https://verbindung.example/app/events?suche=${"stiftungsfest+".repeat(12)}`,
  },
};
