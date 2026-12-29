export const contrastPairs = [
  { foreground: "onSurface", background: "background", minimum: 4.5 },
  { foreground: "primary", background: "background", minimum: 4.5 },
  { foreground: "outline", background: "background", minimum: 3 },
];

const ramps: Readonly<Record<string, string>> = {
  violet: "#B3A5EA",
  green: "#13412C",
};

export const contrastBrands = Object.keys(ramps);

export function resolveColor(color: string, brand: string): string {
  return color.startsWith("var(--kcms-brand-") ? (ramps[brand] ?? "") : color;
}

export function contrastRatio(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function luminance(color: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const value = Number.parseInt(color.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
