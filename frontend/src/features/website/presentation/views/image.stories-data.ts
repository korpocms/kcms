import type { ImageControl } from "./editor-field";

/**
 * Pictures drawn for the stories, each a landscape in its own colours, so
 * no photo of anyone is needed.
 */
export function storyImage(index: number): string {
  const hue = (index * 67 + 200) % 360;
  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'%3E%3Crect width='300' height='200' fill='hsl(${hue} 45%25 70%25)'/%3E%3Cpath d='M0 150 Q75 100 150 150 T300 140 V200 H0Z' fill='hsl(${(hue + 120) % 360} 30%25 40%25)'/%3E%3C/svg%3E`;
}

/** An image field without an image. */
export const noImage: ImageControl = {
  kind: "image",
  imageId: null,
  alt: "",
  isDecorative: false,
  preview: { kind: "none" },
  maxLength: 300,
};
