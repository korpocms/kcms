import path from "node:path";
import type {
  ArchitectureRule,
  CheckContext,
  Violation,
} from "../../infrastructure/architecture-rule";

const UI_PACKAGE = "package:ui";
const TOKENS_LAYER = "tokens";
const THEMES = ["light", "dark"] as const;

type ContrastPair = {
  readonly foreground: string;
  readonly background: string;
  readonly minimum: number;
};

type Contrast = {
  readonly pairs: readonly ContrastPair[];
  readonly ratio: (foreground: string, background: string) => number;
};

/**
 * ARCH-27 for the design tokens: every pair of colour tokens listed in
 * the tokens' contrast.ts meets its minimum contrast ratio in every theme.
 * The theme values and the pairs are plain modules without vanilla-extract,
 * so the rule imports them from the tokens layer of @kcms/ui directly.
 */
const rule: ArchitectureRule = {
  name: "TokenPairsMeetContrast",
  matrixId: "ARCH-27",
  message: {
    rule: "Every colour pair in packages/ui/src/tokens/contrast.ts meets its minimum contrast ratio in the light and the dark theme: 4.5:1 for text, 3:1 for outlines, focus indicators, and other non-text items (WCAG 2.2 AA, 1.4.3 and 1.4.11).",
    why: "Components take every colour from tokens, so a token pair that is readable in both themes keeps every text and control built from it readable. A failing pair would put unreadable text or invisible focus rings into every screen that uses it, in a theme a reviewer may never look at.",
    howToFix:
      "Choose another primitive for the failing token in the theme that fails, in tokens/light.ts or tokens/dark.ts, usually a darker step of the ramp in light and a lighter one in dark. Never lower the minimum of the pair or remove it from contrastPairs.",
    bad: `// tokens/dark.ts
onSurfaceMuted: neutral[600], // 2.6:1 on background`,
    good: `// tokens/dark.ts
onSurfaceMuted: neutral[300], // 10.5:1 on background`,
  },
  async check(context) {
    const directory = tokensDirectory(context);
    const relative = (file: string): string =>
      path
        .relative(context.repositoryRoot, path.join(directory, file))
        .split(path.sep)
        .join("/");
    const contrast = await loadContrast(directory);
    const violations: Violation[] = [];

    for (const theme of THEMES) {
      const file = `${theme}.ts`;
      const colors = await loadColors(directory, file, theme);
      for (const pair of contrast.pairs) {
        const foreground = colors.get(pair.foreground);
        const background = colors.get(pair.background);
        if (foreground === undefined || background === undefined) {
          const missing =
            foreground === undefined ? pair.foreground : pair.background;
          violations.push({
            file: relative(file),
            detail: `has no colour token "${missing}" for the pair ${pair.foreground} on ${pair.background}`,
          });
          continue;
        }
        const ratio = contrast.ratio(foreground, background);
        if (ratio < pair.minimum) {
          violations.push({
            file: relative(file),
            detail: `${pair.foreground} (${foreground}) on ${pair.background} (${background}) has a contrast ratio of ${ratio.toFixed(2)}:1, below ${pair.minimum}:1`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;

function tokensDirectory(context: CheckContext): string {
  const definition = context.graph.packages.get(UI_PACKAGE);
  const layer = definition?.layers.get(TOKENS_LAYER);
  if (definition === undefined || layer === undefined) {
    throw new Error(
      `The allow-list has no layer "${TOKENS_LAYER}" in package "${UI_PACKAGE}".`,
    );
  }
  return path.join(context.repositoryRoot, definition.path, layer.path);
}

async function loadContrast(directory: string): Promise<Contrast> {
  const module: Record<string, unknown> = await import(
    path.join(directory, "contrast.ts")
  );
  const { contrastPairs, contrastRatio } = module;
  if (!Array.isArray(contrastPairs) || typeof contrastRatio !== "function") {
    throw new Error(
      `${directory}/contrast.ts must export contrastPairs and contrastRatio.`,
    );
  }
  const pairs = contrastPairs.map((entry: unknown): ContrastPair => {
    const pair = entry as Record<string, unknown>;
    if (
      typeof pair.foreground !== "string" ||
      typeof pair.background !== "string" ||
      typeof pair.minimum !== "number"
    ) {
      throw new Error(
        `Every entry of contrastPairs in ${directory}/contrast.ts needs a foreground, a background, and a minimum.`,
      );
    }
    return {
      foreground: pair.foreground,
      background: pair.background,
      minimum: pair.minimum,
    };
  });
  return {
    pairs,
    ratio: (foreground, background) =>
      Number(contrastRatio(foreground, background)),
  };
}

async function loadColors(
  directory: string,
  file: string,
  theme: string,
): Promise<ReadonlyMap<string, string>> {
  const module: Record<string, unknown> = await import(
    path.join(directory, file)
  );
  const values = module[theme] as { color?: unknown } | undefined;
  if (typeof values?.color !== "object" || values.color === null) {
    throw new Error(
      `${directory}/${file} must export "${theme}" with a color object.`,
    );
  }
  return new Map(
    Object.entries(values.color).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}
